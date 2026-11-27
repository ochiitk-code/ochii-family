import { NextResponse } from "next/server";
import { verifySignature, reply } from "@/lib/line";
import { updateSettings } from "@/lib/settings";

type LineEvent = { type: string; replyToken?: string; source?: { type: string; groupId?: string }; message?: { type: string; text?: string } };

/**
 * LINEからの通知（Webhook）。
 * ボットを家族グループに招待すると「join」が届くので、そのグループIDを保存する。
 * 以後、グループで「登録」と送っても保存し直せる。
 */
export async function POST(req: Request) {
  const raw = await req.text();
  if (!verifySignature(raw, req.headers.get("x-line-signature"))) return NextResponse.json({ error: "bad signature" }, { status: 401 });
  const body = JSON.parse(raw) as { events: LineEvent[] };
  for (const ev of body.events ?? []) {
    const groupId = ev.source?.type === "group" ? ev.source.groupId : undefined;
    if (!groupId) continue;
    const isRegister = ev.type === "join" || (ev.type === "message" && ev.message?.type === "text" && ev.message.text?.trim() === "登録");
    if (isRegister) {
      await updateSettings({ line_group_id: groupId });
      if (ev.replyToken) await reply(ev.replyToken, "おちいファミリーです！毎朝6:45にこのグループへ今日の予定をお届けします☀️");
    }
  }
  return NextResponse.json({ ok: true });
}
