"use server";

import { redirect } from "next/navigation";
import { clientIp, isLocked, recordAttempt, verifyPassphrase } from "@/lib/auth";
import { createSession, destroySession } from "@/lib/session";
import { getMembers } from "@/lib/members";

export type LoginState = { error?: string };

export async function login(_prev: LoginState, form: FormData): Promise<LoginState> {
  const ip = await clientIp();
  if (await isLocked(ip)) return { error: "間違いが続いたため15分間ロックしています。少し待ってからもう一度どうぞ。" };

  const passphrase = String(form.get("passphrase") ?? "");
  const memberId = Number(form.get("member"));
  const members = await getMembers();
  if (!members.some((m) => m.id === memberId)) return { error: "名前を選んでください" };

  const ok = await verifyPassphrase(passphrase);
  await recordAttempt(ip, ok);
  if (!ok) return { error: "合言葉が違います" };

  await createSession(memberId);
  redirect("/");
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
