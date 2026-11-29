"use client";

import { useActionState } from "react";
import { login, type LoginState } from "./actions";
import type { Member } from "@/lib/types";
import SecretInput from "@/components/SecretInput";

export default function LoginForm({ members }: { members: Member[] }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  return (
    <form action={action} className="stack" style={{ gap: 20 }}>
      <div className="stack" style={{ gap: 6 }}>
        <label htmlFor="passphrase" className="label">家族の合言葉</label>
        <SecretInput id="passphrase" name="passphrase" required />
        <span className="tiny muted">ひらがな・カタカナ・漢字も使えます</span>
      </div>
      <fieldset className="stack" style={{ gap: 8, border: 0, padding: 0, margin: 0 }}>
        <legend className="label" style={{ marginBottom: 8 }}>あなたはだれ？</legend>
        <div className="member-pick">
          {members.map((m) => (
            <label key={m.id} className="member-option">
              <input type="radio" name="member" value={m.id} required />
              <span className="avatar lg" style={{ background: m.color_bg, color: m.color_fg }}>{m.short_name}</span>
              <span>{m.name}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {state.error && <p role="alert" className="error">{state.error}</p>}
      <button className="btn primary block" disabled={pending}>{pending ? "確認中…" : "はじめる"}</button>
    </form>
  );
}
