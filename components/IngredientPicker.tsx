"use client";

import { useState, useTransition } from "react";
import { addIngredientsAction } from "@/app/(main)/gohan/actions";
import type { Ingredient } from "@/lib/meal-core";

/** 材料にチェックを付けて買い物リストへ */
export default function IngredientPicker({ title, ingredients, openNames }: { title: string; ingredients: Ingredient[]; openNames: string[] }) {
  const norm = (s: string) => s.normalize("NFKC").replace(/\s/g, "");
  const inList = new Set(openNames.map(norm));
  const [checked, setChecked] = useState<boolean[]>(() => ingredients.map((i) => !inList.has(norm(i.name))));
  const [msg, setMsg] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const count = checked.filter(Boolean).length;

  return (
    <div className="stack" style={{ gap: 4 }}>
      <span className="label">材料（5人分）：買う物にチェック</span>
      {ingredients.map((ing, i) => (
        <label key={i} className="row" style={{ minHeight: 34, fontSize: 14 }}>
          <input type="checkbox" className="check" checked={checked[i]} onChange={(e) => setChecked((c) => c.map((v, j) => (j === i ? e.target.checked : v)))} />
          <span>{ing.name} <span className="muted">{ing.amount}</span></span>
          {inList.has(norm(ing.name)) && <span className="tiny muted">（買い物リストにあり）</span>}
        </label>
      ))}
      <button
        type="button"
        className="btn sm"
        disabled={pending || count === 0}
        onClick={() =>
          start(async () => {
            const r = await addIngredientsAction(title, ingredients.filter((_, i) => checked[i]));
            setMsg(r.error ?? r.message ?? null);
          })
        }
      >
        {pending ? "追加中…" : `${count}品を買い物リストへ`}
      </button>
      {msg && <p role="status" className="small" style={{ margin: 0, color: "var(--accent)" }}>{msg}</p>}
    </div>
  );
}
