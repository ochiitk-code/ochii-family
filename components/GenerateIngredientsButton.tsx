"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { generateIngredientsAction } from "@/app/(main)/gohan/actions";
import { SparkIcon } from "./Icons";

export default function GenerateIngredientsButton({ mealId, label }: { mealId: string; label: string }) {
  const router = useRouter();
  const [err, setErr] = useState<string | null>(null);
  const [pending, start] = useTransition();
  return (
    <div className="stack" style={{ gap: 4 }}>
      <button
        type="button"
        className="btn sm"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await generateIngredientsAction(mealId);
            if (r.error) setErr(r.error);
            else router.refresh();
          })
        }
      >
        <SparkIcon />{pending ? "AIが考え中…" : label}
      </button>
      {err && <p role="alert" className="error small">{err}</p>}
    </div>
  );
}
