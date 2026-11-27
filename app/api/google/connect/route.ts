import { NextResponse } from "next/server";
import { readSessionMemberId } from "@/lib/session";
import { buildAuthUrl, googleConfigured } from "@/lib/google";
import { env } from "@/lib/env";

export async function GET() {
  const mid = await readSessionMemberId();
  if (mid == null) return NextResponse.redirect(`${env.appUrl()}/login`);
  if (!googleConfigured()) return NextResponse.redirect(`${env.appUrl()}/settings?google=notconfigured`);
  return NextResponse.redirect(await buildAuthUrl(mid));
}
