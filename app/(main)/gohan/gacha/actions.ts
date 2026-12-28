"use server";

import { revalidatePath } from "next/cache";
import { requireMember } from "@/lib/session";
import { GachaError, getSpin, spinGacha } from "@/lib/gacha";
import { decideDish } from "@/lib/dishes";
import type { GachaResult } from "@/lib/gacha-core";

export type SpinResult = { error?: string; result?: GachaResult; left?: number };

export async function spinGachaAction(): Promise<SpinResult> {
  const me = await requireMember();
  try {
    const r = await spinGacha(me.id);
    revalidatePath("/gohan/gacha");
    return r;
  } catch (e) {
    if (e instanceof GachaError) return { error: e.message };
    console.error("gacha failed", e);
    return { error: "ガチャがうまく回りませんでした。もう一度どうぞ。" };
  }
}

/** ガチャで出た料理に決める */
export async function decideGachaAction(spinId: string): Promise<{ error?: string; message?: string }> {
  const me = await requireMember();
  const spin = await getSpin(spinId);
  if (!spin) return { error: "このカプセルは見つかりませんでした" };
  const r = await decideDish(me.id, spin.title, "gacha", spin.wanted_food_id);
  revalidatePath("/wants");
  revalidatePath("/gohan/gacha");
  return { message: r.wantedDone ? `「${r.wantedDone}」を食べたいリストの「食べた！」にしました。` : "これに決まり！" };
}
