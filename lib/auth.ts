import "server-only";
import bcrypt from "bcryptjs";
import { headers } from "next/headers";
import { db, must } from "./db";
import { env } from "./env";
import { getSettings, updateSettings } from "./settings";
import { normalizePassphrase } from "./auth-core";

export { normalizePassphrase };

const MAX_FAILS = 5;
const LOCK_MINUTES = 15;

export async function clientIp(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for") ?? "").split(",")[0].trim() || h.get("x-real-ip") || "unknown";
}

/** 直近15分の失敗が5回以上ならロック中。成功すればリセット */
export async function isLocked(ip: string): Promise<boolean> {
  const since = new Date(Date.now() - LOCK_MINUTES * 60000).toISOString();
  const rows = must<{ success: boolean }[]>(
    await db().from("login_attempts").select("success").eq("ip", ip).gte("created_at", since).order("created_at", { ascending: false }).limit(MAX_FAILS),
  );
  if (rows.length < MAX_FAILS) return false;
  return rows.every((r) => !r.success);
}

export async function recordAttempt(ip: string, success: boolean) {
  await db().from("login_attempts").insert({ ip, success });
}

/** 合言葉を照合。DBに未設定なら環境変数 INITIAL_PASSPHRASE と照合し、一致したらハッシュをDBに保存する */
export async function verifyPassphrase(raw: string): Promise<boolean> {
  const input = normalizePassphrase(raw);
  const s = await getSettings();
  if (s.passphrase_hash) return bcrypt.compare(input, s.passphrase_hash);
  const initial = env.initialPassphrase();
  if (!initial || input !== normalizePassphrase(initial)) return false;
  await updateSettings({ passphrase_hash: await bcrypt.hash(input, 10) });
  return true;
}

export async function changePassphrase(raw: string) {
  const next = normalizePassphrase(raw);
  if ([...next].length < 6) throw new Error("合言葉は6文字以上にしてください");
  // bcryptは72バイトまでしか見ないため（かな1文字＝3バイト）
  if (Buffer.byteLength(next, "utf8") > 72) throw new Error("合言葉が長すぎます（かななら24文字まで）");
  await updateSettings({ passphrase_hash: await bcrypt.hash(next, 10) });
}
