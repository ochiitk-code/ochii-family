import "server-only";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { env } from "./env";
import { getMembers } from "./members";
import type { Member } from "./types";

export const SESSION_COOKIE = "ochii_session";
const SESSION_DAYS = 90;

function key() {
  return new TextEncoder().encode(env.sessionSecret());
}

export async function createSession(memberId: number) {
  const token = await new SignJWT({ mid: memberId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(key());
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function destroySession() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function readSessionMemberId(): Promise<number | null> {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key());
    return typeof payload.mid === "number" ? payload.mid : null;
  } catch {
    return null;
  }
}

/** ログイン中のメンバー。未ログインならログイン画面へ */
export async function requireMember(): Promise<Member> {
  const id = await readSessionMemberId();
  if (id == null) redirect("/login");
  const me = (await getMembers()).find((m) => m.id === id);
  if (!me) redirect("/login");
  return me;
}

export async function requireAdmin(): Promise<Member> {
  const me = await requireMember();
  if (me.role !== "admin") throw new Error("管理者のみ操作できます");
  return me;
}
