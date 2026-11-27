import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { db, must } from "./db";
import { env } from "./env";
import { decrypt, encrypt } from "./crypto";
import { toRow, type GEvent } from "./google-core";
import { addDays, jstDate } from "./time";

const SCOPES = ["openid", "email", "https://www.googleapis.com/auth/calendar.readonly"];
const redirectUri = () => `${env.appUrl()}/api/google/callback`;
const stateKey = () => new TextEncoder().encode(env.sessionSecret() + ":google");

export function googleConfigured() {
  return !!(env.googleClientId() && env.googleClientSecret());
}

export async function buildAuthUrl(memberId: number) {
  const state = await new SignJWT({ mid: memberId }).setProtectedHeader({ alg: "HS256" }).setExpirationTime("10m").sign(stateKey());
  const p = new URLSearchParams({
    client_id: env.googleClientId(),
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: SCOPES.join(" "),
    access_type: "offline",
    prompt: "consent",
    include_granted_scopes: "true",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${p}`;
}

export async function verifyState(state: string): Promise<number | null> {
  try {
    const { payload } = await jwtVerify(state, stateKey());
    return typeof payload.mid === "number" ? payload.mid : null;
  } catch {
    return null;
  }
}

async function tokenRequest(body: Record<string, string>) {
  const res = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ client_id: env.googleClientId(), client_secret: env.googleClientSecret(), ...body }),
  });
  const j = await res.json();
  if (!res.ok) throw new Error(`Googleトークン取得に失敗: ${j.error ?? res.status}`);
  return j as { access_token: string; refresh_token?: string };
}

async function gget<T>(url: string, accessToken: string): Promise<T> {
  const res = await fetch(url, { headers: { Authorization: `Bearer ${accessToken}` }, cache: "no-store" });
  if (!res.ok) throw new Error(`Google APIエラー ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

/** 連携完了：トークンを暗号化して保存し、カレンダー一覧を取り込む（メインのカレンダーは最初から有効） */
export async function completeConnect(memberId: number, code: string) {
  const tok = await tokenRequest({ code, grant_type: "authorization_code", redirect_uri: redirectUri() });
  if (!tok.refresh_token) throw new Error("更新用トークンが取得できませんでした。もう一度連携してください。");
  const me = await gget<{ email: string }>("https://openidconnect.googleapis.com/v1/userinfo", tok.access_token);
  const acc = must<{ id: string }>(
    await db()
      .from("google_accounts")
      .upsert({ member_id: memberId, email: me.email, refresh_token_enc: encrypt(tok.refresh_token) }, { onConflict: "member_id,email" })
      .select("id")
      .single(),
  );
  await refreshCalendarList(acc.id, tok.access_token, memberId);
  await syncAccount(acc.id);
}

async function refreshCalendarList(accountId: string, accessToken: string, memberId: number) {
  const list = await gget<{ items: { id: string; summary: string; summaryOverride?: string; primary?: boolean }[] }>(
    "https://www.googleapis.com/calendar/v3/users/me/calendarList?minAccessRole=reader",
    accessToken,
  );
  const existing = must<{ calendar_id: string }[]>(await db().from("calendar_sources").select("calendar_id").eq("google_account_id", accountId));
  const known = new Set(existing.map((e) => e.calendar_id));
  const rows = list.items
    .filter((c) => !known.has(c.id))
    .map((c) => ({ google_account_id: accountId, calendar_id: c.id, name: c.summaryOverride ?? c.summary, member_ids: [memberId], enabled: !!c.primary }));
  if (rows.length) must(await db().from("calendar_sources").insert(rows));
}

async function accessTokenFor(accountId: string) {
  const acc = must<{ refresh_token_enc: string }>(await db().from("google_accounts").select("refresh_token_enc").eq("id", accountId).single());
  const tok = await tokenRequest({ refresh_token: decrypt(acc.refresh_token_enc), grant_type: "refresh_token" });
  return tok.access_token;
}

/** 1つの連携アカウントの有効なカレンダーを同期（過去7日〜60日先） */
export async function syncAccount(accountId: string) {
  const sources = must<{ id: string; calendar_id: string }[]>(
    await db().from("calendar_sources").select("id, calendar_id").eq("google_account_id", accountId).eq("enabled", true),
  );
  if (!sources.length) return 0;
  const token = await accessTokenFor(accountId);
  const fromDate = addDays(jstDate(), -7);
  const toDate = addDays(jstDate(), 60);
  const timeMin = new Date(Date.now() - 7 * 86400000).toISOString();
  const timeMax = new Date(Date.now() + 61 * 86400000).toISOString();
  let total = 0;
  for (const s of sources) {
    const events: GEvent[] = [];
    let pageToken: string | undefined;
    do {
      const p = new URLSearchParams({ timeMin, timeMax, singleEvents: "true", orderBy: "startTime", maxResults: "250" });
      if (pageToken) p.set("pageToken", pageToken);
      const res = await gget<{ items: GEvent[]; nextPageToken?: string }>(
        `https://www.googleapis.com/calendar/v3/calendars/${encodeURIComponent(s.calendar_id)}/events?${p}`,
        token,
      );
      events.push(...res.items);
      pageToken = res.nextPageToken;
    } while (pageToken && events.length < 2500);

    const rows = events.map((e) => toRow(s.id, e)).filter((r): r is NonNullable<typeof r> => !!r);
    const now = new Date().toISOString();
    if (rows.length) {
      // items・memo（アプリ側の追記）は送らないので上書きされない
      must(await db().from("google_events").upsert(rows.map((r) => ({ ...r, synced_at: now })), { onConflict: "source_id,google_event_id" }));
    }
    // Google側で消えた予定を削除（同期した期間内のみ）
    const ids = new Set(rows.map((r) => r.google_event_id));
    const stored = must<{ id: string; google_event_id: string }[]>(
      await db().from("google_events").select("id, google_event_id").eq("source_id", s.id).gte("end_date", fromDate).lte("start_date", toDate),
    );
    const gone = stored.filter((r) => !ids.has(r.google_event_id)).map((r) => r.id);
    if (gone.length) must(await db().from("google_events").delete().in("id", gone));
    must(await db().from("calendar_sources").update({ last_synced_at: now }).eq("id", s.id));
    total += rows.length;
  }
  return total;
}

/** 全員分を同期。1人が失敗しても他は続ける */
export async function syncAll() {
  const accounts = must<{ id: string; email: string }[]>(await db().from("google_accounts").select("id, email"));
  const results: string[] = [];
  for (const a of accounts) {
    try {
      results.push(`${a.email}: ${await syncAccount(a.id)}件`);
    } catch (e) {
      results.push(`${a.email}: 失敗 ${(e as Error).message}`);
    }
  }
  return results;
}
