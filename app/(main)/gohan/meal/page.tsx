import Link from "next/link";
import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { canSeeDinner } from "@/lib/meals";
import type { Meal } from "@/lib/meals";
import { SLOT_LABEL, SLOTS, type Slot } from "@/lib/meal-core";
import { formatMD, isValidDate, jstDate } from "@/lib/time";
import SubmitButton from "@/components/SubmitButton";
import IngredientPicker from "@/components/IngredientPicker";
import GenerateIngredientsButton from "@/components/GenerateIngredientsButton";
import { deleteMealAction, saveMealAction } from "../actions";

// AIの呼び出しを含むので長めに待つ
export const maxDuration = 60;

export default async function MealPage({ searchParams }: { searchParams: Promise<{ date?: string; slot?: string }> }) {
  const me = await requireMember();
  const sp = await searchParams;
  const date = isValidDate(sp.date) ? sp.date : jstDate();
  const slot: Slot = (SLOTS as string[]).includes(sp.slot ?? "") ? (sp.slot as Slot) : "dinner";
  const back = `/gohan?date=${date}`;
  const head = (
    <div className="page-head">
      <h1 className="title">{formatMD(date)} {SLOT_LABEL[slot]}ごはん</h1>
      <Link href={back} className="small">戻る</Link>
    </div>
  );

  if (slot === "dinner" && !(await canSeeDinner(date, me.id))) {
    return (
      <main className="page">
        {head}
        <section className="card">
          <strong>今夜の夕食はクイズ中です</strong>
          <p className="small muted" style={{ margin: 0 }}>18:00に公開されます。予想は「ごはん」の献立画面からどうぞ。夕食を決めた人だけが、締め切り前に中身を見たり直したりできます。</p>
          <Link href={back} className="btn primary">クイズに答える</Link>
        </section>
      </main>
    );
  }

  const [members, mealRes, wanted, open] = await Promise.all([
    getMembers(),
    db().from("meals").select("*").eq("date", date).eq("slot", slot).maybeSingle(),
    db().from("wanted_foods").select("id, name, created_by, kind").eq("status", "wanted").order("created_at", { ascending: false }).then((r) => must<{ id: string; name: string; created_by: number; kind: string }[]>(r)),
    db().from("shopping_items").select("name").eq("status", "open").then((r) => must<{ name: string }[]>(r)),
  ]);
  const meal = (mealRes.data as Meal) ?? null;
  const mm = memberMap(members);

  return (
    <main className="page">
      {head}
      <form action={saveMealAction} className="card" style={{ gap: 14 }}>
        <input type="hidden" name="date" value={date} />
        <input type="hidden" name="slot" value={slot} />
        <div className="field">
          <label className="label" htmlFor="m-title">主な料理</label>
          <input id="m-title" name="title" className="input" required maxLength={40} defaultValue={meal?.title} placeholder="例：豚の生姜焼き" />
        </div>
        <div className="field">
          <label className="label" htmlFor="m-sides">副菜・汁物など（任意）</label>
          <input id="m-sides" name="sides" className="input" maxLength={80} defaultValue={meal?.sides ?? ""} placeholder="例：キャベツの千切り・味噌汁" />
        </div>
        <div className="field">
          <label className="label" htmlFor="m-memo">メモ（任意）</label>
          <input id="m-memo" name="memo" className="input" maxLength={200} defaultValue={meal?.memo ?? ""} placeholder={slot === "lunch" ? "例：翔はお弁当" : ""} />
        </div>
        <div className="field">
          <label className="label" htmlFor="m-wanted">食べたいものから選んだ？（その日の夜に「食べた！」になります）</label>
          <select id="m-wanted" name="wanted" className="select" defaultValue={meal?.wanted_food_id ?? ""}>
            <option value="">選ばない</option>
            {wanted.map((w) => <option key={w.id} value={w.id}>{w.name}（{mm.get(w.created_by)?.name}）</option>)}
          </select>
        </div>
        {slot === "dinner" && date >= jstDate() && (
          <p className="tiny muted" style={{ margin: 0 }}>夕食を登録すると、その日の「夕食当てクイズ」が自動で作られます。登録した人は答えを知っているので、クイズには参加できません。</p>
        )}
        <SubmitButton pendingText={slot === "dinner" ? "保存・クイズ作成中…" : "保存中…"}>{meal ? "保存する" : "登録する"}</SubmitButton>
      </form>

      {meal && (
        <section className="card">
          <h2 className="h2">材料</h2>
          {meal.ingredients.length > 0 ? (
            <>
              <IngredientPicker title={meal.title} ingredients={meal.ingredients} openNames={open.map((o) => o.name)} />
              <GenerateIngredientsButton mealId={meal.id} label="材料をAIに出し直してもらう" />
            </>
          ) : (
            <>
              <p className="small muted" style={{ margin: 0 }}>材料はまだありません。AIに5人分の材料を出してもらい、買う物を買い物リストに追加できます。</p>
              <GenerateIngredientsButton mealId={meal.id} label="材料をAIに出してもらう" />
            </>
          )}
        </section>
      )}

      {meal && (
        <form action={deleteMealAction.bind(null, meal.id)}>
          <button className="btn danger block">この献立を削除</button>
        </form>
      )}
    </main>
  );
}
