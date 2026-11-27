import "server-only";
import { cache } from "react";
import { db, must } from "./db";
import type { Member } from "./types";

export const getMembers = cache(async (): Promise<Member[]> => {
  return must(await db().from("members").select("*").order("sort"));
});

export function memberMap(members: Member[]): Map<number, Member> {
  return new Map(members.map((m) => [m.id, m]));
}
