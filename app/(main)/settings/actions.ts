"use server";

import { revalidatePath } from "next/cache";
import { db, must } from "@/lib/db";
import { requireAdmin, requireMember } from "@/lib/session";
import { changePassphrase } from "@/lib/auth";
import { getSettings, updateSettings } from "@/lib/settings";
import { addPoints, countPointsSince } from "@/lib/points";
import { sendMorning } from "@/lib/notify";
import { syncAccount } from "@/lib/google";
import { jstDate, mondayOf } from "@/lib/time";

export type FormState = { message?: string; error?: string };

export async function setEveningNotify(on: boolean) {
  const me = await requireMember();
  must(await db().from("members").update({ notify_evening: on }).eq("id", me.id));
  revalidatePath("/settings");
}

export async function saveCalendars(accountId: string, form: FormData) {
  const me = await requireMember();
  const acc = must<{ member_id: number }>(await db().from("google_accounts").select("member_id").eq("id", accountId).single());
  if (acc.member_id !== me.id) throw new Error("自分の連携だけ変更できます");
  const sources = must<{ id: string }[]>(await db().from("calendar_sources").select("id").eq("google_account_id", accountId));
  for (const s of sources) {
    const members = form.getAll(`m_${s.id}`).map(Number).filter((n) => n >= 1 && n <= 5);
    must(
      await db()
        .from("calendar_sources")
        .update({ enabled: form.get(`on_${s.id}`) === "on", member_ids: members.length ? members : [me.id] })
        .eq("id", s.id),
    );
  }
  await syncAccount(accountId).catch((e) => console.error(e));
  revalidatePath("/settings");
  revalidatePath("/calendar");
}

export async function disconnectGoogle(accountId: string) {
  const me = await requireMember();
  must(await db().from("google_accounts").delete().eq("id", accountId).eq("member_id", me.id));
  revalidatePath("/settings");
  revalidatePath("/calendar");
}

export async function addFamilyQuote(_prev: FormState, form: FormData): Promise<FormState> {
  const me = await requireMember();
  const body = String(form.get("body") ?? "").trim().replace(/^「|」$/g, "");
  const speaker = String(form.get("speaker") ?? "").trim();
  if (!body) return { error: "一言を入力してください" };
  must(await db().from("quotes").insert({ body: body.slice(0, 80), source: speaker ? `${speaker.slice(0, 20)}（家族の迷言）` : "家族の迷言", kind: "family", created_by: me.id }));
  const s = await getSettings();
  const thisWeek = await countPointsSince(me.id, "quote", mondayOf(jstDate()));
  let message = "登録しました！近いうちに「今日の一言」に登場します";
  if (thisWeek < 3) {
    await addPoints(me.id, s.points_quote, "quote", `家族の迷言を登録：${body.slice(0, 20)}`);
    message += `（+${s.points_quote}pt）`;
  }
  revalidatePath("/settings");
  return { message };
}

export async function deleteFamilyQuote(id: number) {
  const me = await requireMember();
  const q = must<{ created_by: number | null }>(await db().from("quotes").select("created_by").eq("id", id).eq("kind", "family").single());
  if (q.created_by !== me.id && me.role !== "admin") throw new Error("登録した人か管理者だけが削除できます");
  must(await db().from("quotes").delete().eq("id", id));
  revalidatePath("/settings");
}

export async function updatePassphrase(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const a = String(form.get("next") ?? "");
  const b = String(form.get("confirm") ?? "");
  if (a.normalize("NFKC").trim() !== b.normalize("NFKC").trim()) return { error: "確認用と一致しません" };
  try {
    await changePassphrase(a);
    return { message: "合言葉を変更しました。家族に新しい合言葉を伝えてください" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}

export async function updatePointSettings(_prev: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const n = (k: string) => Math.max(0, Math.min(100, Number(form.get(k)) || 0));
  await updateSettings({
    points_request: n("points_request"),
    points_self: n("points_self"),
    points_shopping: n("points_shopping"),
    points_wanted: n("points_wanted"),
    points_quote: n("points_quote"),
    points_quiz: n("points_quiz"),
    points_meal: n("points_meal"),
    ai_daily_limit: Math.max(0, Math.min(200, Number(form.get("ai_daily_limit")) || 0)),
    gacha_daily_limit: Math.max(0, Math.min(20, Number(form.get("gacha_daily_limit")) || 0)),
  });
  revalidatePath("/settings");
  return { message: "保存しました" };
}

export async function sendTestMorning(_prev: FormState): Promise<FormState> {
  await requireAdmin();
  const r = await sendMorning({ force: true, kind: "test" });
  return r.ok ? { message: "LINEグループに送信しました" } : { error: r.error === "no_group" ? "LINEグループが未登録です" : `送信に失敗しました：${r.error}` };
}
