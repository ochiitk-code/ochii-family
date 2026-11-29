"use client";

import { useState, useTransition } from "react";
import { answerQuizAction } from "@/app/(main)/gohan/actions";

export default function DinnerQuiz({ date, choices, myChoice, answeredNames, points }: { date: string; choices: string[]; myChoice: number | null; answeredNames: string[]; points: number }) {
  const [picked, setPicked] = useState<number | null>(myChoice);
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="stack" style={{ gap: 8 }}>
      <span className="small">今夜の夕食はどれ？ 18:00締め切り・当たると+{points}pt</span>
      <div className="stack" style={{ gap: 6 }} role="radiogroup" aria-label="夕食当てクイズ">
        {choices.map((c, i) => (
          <button
            key={i}
            type="button"
            role="radio"
            aria-checked={picked === i}
            disabled={pending}
            className={picked === i ? "btn primary" : "btn"}
            style={{ justifyContent: "flex-start" }}
            onClick={() => {
              const prev = picked;
              setPicked(i);
              setErr(null);
              start(async () => {
                const r = await answerQuizAction(date, i);
                if (r.error) {
                  setPicked(prev);
                  setErr(r.error);
                }
              });
            }}
          >
            {"ABCD"[i]}. {c}
          </button>
        ))}
      </div>
      <span className="tiny muted">{picked != null ? "予想しました（締め切りまで変更できます）。" : ""}{answeredNames.length ? `回答済み：${answeredNames.join("・")}` : "まだ誰も答えていません"}</span>
      {err && <p role="alert" className="error small">{err}</p>}
    </div>
  );
}
