import { NextResponse } from "next/server";
import { readSessionMemberId } from "@/lib/session";
import { db } from "@/lib/db";

export async function POST(req: Request) {
  const mid = await readSessionMemberId();
  if (mid == null) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const sub = (await req.json()) as { endpoint?: string; keys?: { p256dh?: string; auth?: string } };
  if (!sub.endpoint || !sub.keys?.p256dh || !sub.keys?.auth) return NextResponse.json({ error: "invalid" }, { status: 400 });
  const { error } = await db()
    .from("push_subscriptions")
    .upsert({ member_id: mid, endpoint: sub.endpoint, p256dh: sub.keys.p256dh, auth: sub.keys.auth }, { onConflict: "endpoint" });
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}

export async function DELETE(req: Request) {
  const mid = await readSessionMemberId();
  if (mid == null) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const { endpoint } = (await req.json()) as { endpoint?: string };
  if (endpoint) await db().from("push_subscriptions").delete().eq("endpoint", endpoint).eq("member_id", mid);
  return NextResponse.json({ ok: true });
}
