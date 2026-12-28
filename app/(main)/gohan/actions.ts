"use server";

import { revalidatePath } from "next/cache";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { AiError, type ChatTurn } from "@/lib/gemini";
import { askMenu, mealIngredients, remainingAiQuota } from "@/lib/menu-ai";
import { decideDish } from "@/lib/dishes";
import { ingredientsToAdd, type Ingredient, type Proposal } from "@/lib/meal-core";

export type ActionResult = { error?: string; message?: string };

/** 料理名から5人分の材料をAIに出してもらう */
export async function dishIngredientsAction(title: string, sides: string | null = null): Promise<{ error?: string; ingredients?: Ingredient[]; openNames?: string[] }> {
  const me = await requireMember();
  try {
    const [ingredients, open] = await Promise.all([
      mealIngredients(me.id, title.slice(0, 40), sides?.slice(0, 80) ?? null),
      db().from("shopping_items").select("name").eq("status", "open").then((r) => must<{ name: string }[]>(r)),
    ]);
    return { ingredients, openNames: open.map((o) => o.name) };
  } catch (e) {
    return { error: e instanceof AiError ? e.message : "材料を出せませんでした。もう一度どうぞ。" };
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
  revalidatePath("/shopping");
  revalidatePath("/");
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

/** AIの提案に決める（食べたいリストの料理なら「食べた！」にする） */
export async function decideProposalAction(p: Proposal): Promise<ActionResult> {
  const me = await requireMember();
  try {
    const r = await decideDish(me.id, p.title, "ask", p.wantedFoodId);
    revalidatePath("/wants");
    return { message: r.wantedDone ? `これに決定。「${r.wantedDone}」を食べたいリストの「食べた！」にしました。` : "これに決定！ 材料は下から買い物リストへ入れられます。" };
  } catch {
    return { error: "うまくいきませんでした。もう一度どうぞ。" };
  }
}
