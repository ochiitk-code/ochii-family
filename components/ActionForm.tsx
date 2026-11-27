"use client";

import { useActionState } from "react";
import type { FormState } from "@/app/(main)/settings/actions";

/** 結果メッセージを表示するフォーム */
export default function ActionForm({ action, children, className = "stack", style }: { action: (prev: FormState, form: FormData) => Promise<FormState>; children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  const [state, run] = useActionState<FormState, FormData>(action, {});
  return (
    <form action={run} className={className} style={{ gap: 12, ...style }}>
      {children}
      {state.message && <p role="status" className="small" style={{ color: "var(--accent)", margin: 0 }}>{state.message}</p>}
      {state.error && <p role="alert" className="error">{state.error}</p>}
    </form>
  );
}
