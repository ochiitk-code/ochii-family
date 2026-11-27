import { NextResponse, type NextRequest } from "next/server";
import { readSessionMemberId } from "@/lib/session";
import { completeConnect, verifyState } from "@/lib/google";
import { env } from "@/lib/env";

export async function GET(req: NextRequest) {
  const back = (q: string) => NextResponse.redirect(`${env.appUrl()}/settings?google=${q}#google`);
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state") ?? "";
  if (!code) return back("cancelled");
  const mid = await verifyState(state);
  // 連携を始めた人と、今ログインしている人が同じであること
  if (mid == null || mid !== (await readSessionMemberId())) return back("invalid");
  try {
    await completeConnect(mid, code);
    return back("ok");
  } catch (e) {
    console.error(e);
    return back("error");
  }
}
