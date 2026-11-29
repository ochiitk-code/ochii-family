"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { isValidDate } from "@/lib/time";
import { AiError, type ChatTurn } from "@/lib/gemini";
import { askMenu, mealIngredients, remainingAiQuota } from "@/lib/menu-ai";
import { answerQuiz, canSeeDinner, deleteMeal, getMeal, saveMeal } from "@/lib/meals";
import { ingredientsToAdd, SLOTS, type Ingredient, type Proposal, type Slot } from "@/lib/meal-core";

function refresh() {
  revalidatePath("/gohan");
  revalidatePath("/");
  revalidatePath("/shopping");
}

function parseSlot(v: FormDataEntryValue | null): Slot {
  const s = String(v ?? "");
  if (!(SLOTS as string[]).includes(s)) throw new Error("朝・昼・夕を選んでください");
  return s as Slot;
}

export async function saveMealAction(form: FormData) {
  const me = await requireMember();
  const date = String(form.get("date") ?? "");
  const slot = parseSlot(form.get("slot"));
  const title = String(form.get("title") ?? "").trim();
  if (!isValidDate(date) || !title) throw new Error("日付と料理を入力してください");
  if (slot === "dinner" && !(await canSeeDinner(date, me.id))) throw new Error("クイズ中の夕食は18:00以降に修正できます");
  const wanted = String(form.get("wanted") ?? "");
  await saveMeal(
    { date, slot, title, sides: String(form.get("sides") ?? "").trim() || null, memo: String(form.get("memo") ?? "").trim() || null, wantedFoodId: wanted || null },
    me.id,
  );
  refresh();
  redirect(`/gohan?date=${date}`);
}

export async function deleteMealAction(id: string) {
  const me = await requireMember();
  const meal = await getMeal(id);
  if (!meal) return;
  if (meal.slot === "dinner" && !(await canSeeDinner(meal.date, me.id))) throw new Error("クイズ中の夕食は18:00以降に削除できます");
  await deleteMeal(id);
  refresh();
  redirect(`/gohan?date=${meal.date}`);
}

export type ActionResult = { error?: string; message?: string };

/** 手入力の献立の材料をAIに出してもらう */
export async function generateIngredientsAction(mealId: string): Promise<ActionResult> {
  const me = await requireMember();
  const meal = await getMeal(mealId);
  if (!meal) return { error: "献立が見つかりません" };
  try {
    const ingredients = await mealIngredients(me.id, meal.title, meal.sides);
    must(await db().from("meals").update({ ingredients }).eq("id", mealId));
    revalidatePath("/gohan/meal");
    return { message: "材料を出しました" };
  } catch (e) {
    return { error: e instanceof AiError ? e.message : "材料を出せませんでした" };
  }
}

/** 選んだ材料を買い物リストへ（すでに入っている品は足さない） */
export async function addIngredientsAction(forTitle: string, selected: Ingredient[]): Promise<ActionResult> {
  const me = await requireMember();
  const open = must<{ name: string }[]>(await db().from("shopping_items").select("name").eq("status", "open"));
  const items = ingredientsToAdd(selected, open.map((o) => o.name));
  if (items.length) {
    must(
      await db().from("shopping_items").insert(
        items.map((i) => ({ name: i.name.slice(0, 60), quantity: i.amount || null, memo: `${forTitle.slice(0, 30)}用`, store: "super", added_by: me.id })),
      ),
    );
  }
  refresh();
  const skipped = selected.length - items.length;
  return { message: `${items.length}品を買い物リストに追加しました${skipped ? `（${skipped}品はすでにリストにあります）` : ""}` };
}

export async function askAction(history: ChatTurn[], text: string): Promise<{ error?: string; message?: string; proposals?: Proposal[]; remaining?: number }> {
  const me = await requireMember();
  if (!text.trim()) return { error: "相談したいことを入力してください" };
  try {
    const r = await askMenu(me.id, history, text);
    return { ...r, remaining: await remainingAiQuota() };
  } catch (e) {
    if (e instanceof AiError) return { error: e.message, remaining: await remainingAiQuota() };
    console.error(e);
    return { error: "うまくいきませんでした。もう一度どうぞ。" };
  }
}

export async function decideProposalAction(p: Proposal, date: string, slot: Slot): Promise<ActionResult> {
  const me = await requireMember();
  if (!isValidDate(date) || !(SLOTS as string[]).includes(slot)) return { error: "日付と朝・昼・夕を選んでください" };
  if (slot === "dinner" && !(await canSeeDinner(date, me.id))) return { error: "その日の夕食はクイズ中のため、18:00以降に変更できます" };
  await saveMeal({ date, slot, title: p.title, sides: p.sides || null, memo: null, wantedFoodId: p.wantedFoodId, ingredients: p.ingredients }, me.id);
  refresh();
  return { message: "献立に登録しました" };
}

export async function answerQuizAction(date: string, choice: number): Promise<ActionResult> {
  const me = await requireMember();
  try {
    await answerQuiz(date, me.id, choice);
    revalidatePath("/gohan");
    return { message: "予想しました" };
  } catch (e) {
    return { error: (e as Error).message };
  }
}
