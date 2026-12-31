import "server-only";
import { db, must } from "./db";

export type FamilySettings = {
  passphrase_hash: string | null;
  line_group_id: string | null;
  points_request: number;
  points_self: number;
  points_shopping: number;
  points_wanted: number;
  points_quote: number;
  points_quiz: number;
  points_meal: number;
  ai_daily_limit: number;
  gacha_daily_limit: number;
  points_watch: number;
};

export async function getSettings(): Promise<FamilySettings> {
  return must(await db().from("family_settings").select("*").eq("id", 1).single());
}

export async function updateSettings(patch: Partial<FamilySettings>) {
  must(await db().from("family_settings").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", 1));
}
