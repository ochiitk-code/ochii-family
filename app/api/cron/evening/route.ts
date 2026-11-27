import { NextResponse } from "next/server";
import { isCronRequest } from "@/lib/cron-auth";
import { sendEvening } from "@/lib/notify";

export const maxDuration = 60;

export async function POST(req: Request) {
  if (!isCronRequest(req)) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  return NextResponse.json(await sendEvening());
}
