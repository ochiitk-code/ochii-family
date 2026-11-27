import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-auth";
import { syncAll } from "@/lib/google";
import { sendMorning } from "@/lib/notify";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isCronRequest(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  await syncAll().catch((e) => console.error("sync before morning failed", e)); // 通知の直前に最新化
  return NextResponse.json(await sendMorning());
}
