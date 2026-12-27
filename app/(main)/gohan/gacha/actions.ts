"use server";

import { revalidatePath } from "next/cache";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { addDays, isValidDate, jstDate } from "@/lib/time";
import { saveMeal } from "@/lib/meals";
import { isQuizOpen, SLOTS, SLOT_LABEL, type Slot } from "@/lib/meal-core";
import { GachaError, getSpin, spinGacha, type GachaResult } from "@/lib/gacha";

export type SpinResult = { error?: string; result?: GachaResult; left?: number };
export type RegisterResult = { error?: string; message?: string; mealHref?: string };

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

/** ガチャで出た献立を登録する。すでに登録されている枠には上書きしない */
export async function registerGachaAction(spinId: string, date: string, slot: Slot): Promise<RegisterResult> {
  const me = await requireMember();
  const today = jstDate();
  if (!isValidDate(date) || date < today || date > addDays(today, 6) || !(SLOTS as string[]).includes(slot)) return { error: "日付と朝・昼・夕を選んでください" };
  const spin = await getSpin(spinId);
  if (!spin) return { error: "このカプセルは見つかりませんでした" };
  if (spin.meal_id) return { error: "このカプセルはもう献立に登録しました" };
  const existing = await db().from("meals").select("id").eq("date", date).eq("slot", slot).maybeSingle();
  if (existing.data) return { error: `${+date.slice(5, 7)}/${+date.slice(8)}の${SLOT_LABEL[slot]}ごはんはもう決まっています。ほかの日か時間を選んでください。` };

  const meal = await saveMeal({ date, slot, title: spin.title, sides: null, memo: null, wantedFoodId: spin.wanted_food_id, ingredients: [] }, me.id);
  must(await db().from("gacha_spins").update({ meal_id: meal.id }).eq("id", spin.id));
  revalidatePath("/gohan");
  revalidatePath("/gohan/gacha");
  revalidatePath("/");
  return {
    message: `${+date.slice(5, 7)}/${+date.slice(8)}の${SLOT_LABEL[slot]}ごはんに登録しました。${slot === "dinner" && isQuizOpen(date) ? "夕食当てクイズも作りました。" : ""}`,
    mealHref: `/gohan/meal?date=${date}&slot=${slot}`,
  };
}
