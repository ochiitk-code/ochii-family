import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { env } from "./env";

/** LINEの家族グループにテキストを送る（Messaging APIのプッシュ。グループ人数分が通数になる） */
export async function pushToGroup(groupId: string, text: string) {
  const res = await fetch("https://api.line.me/v2/bot/message/push", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.lineChannelToken()}` },
    body: JSON.stringify({ to: groupId, messages: [{ type: "text", text: text.slice(0, 5000) }] }),
  });
  if (!res.ok) throw new Error(`LINE送信エラー ${res.status}: ${await res.text()}`);
}

/** 返信（無料・通数に数えない） */
export async function reply(replyToken: string, text: string) {
  try {
    await fetch("https://api.line.me/v2/bot/message/reply", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.lineChannelToken()}` },
      body: JSON.stringify({ replyToken, messages: [{ type: "text", text }] }),
    });
  } catch (e) {
    console.error("LINE reply failed", e); // 返信に失敗しても登録は済んでいる
  }
}

export function verifySignature(rawBody: string, signature: string | null): boolean {
  const secret = env.lineChannelSecret();
  if (!secret || !signature) return false;
  const expected = createHmac("sha256", secret).update(rawBody).digest();
  const given = Buffer.from(signature, "base64");
  return given.length === expected.length && timingSafeEqual(given, expected);
}
