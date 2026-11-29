"use client";

import { useState } from "react";

/**
 * 合言葉の入力欄。
 * type="password" だとスマホやPCでかな入力（日本語入力）ができないため、
 * 通常のテキスト欄を伏せ字で表示して、ひらがな・カタカナ・漢字の合言葉も入れられるようにする。
 */
export default function SecretInput(props: { id: string; name: string; required?: boolean; minLength?: number }) {
  const [show, setShow] = useState(false);
  return (
    <div className="row" style={{ gap: 6 }}>
      <input
        {...props}
        type="text"
        className="input grow"
        autoComplete="off"
        autoCorrect="off"
        autoCapitalize="off"
        spellCheck={false}
        style={show ? undefined : ({ WebkitTextSecurity: "disc", textSecurity: "disc" } as React.CSSProperties)}
      />
      <button type="button" className="btn sm" onClick={() => setShow((v) => !v)} aria-pressed={show} aria-label={show ? "合言葉を隠す" : "合言葉を表示する"}>
        {show ? "隠す" : "表示"}
      </button>
    </div>
  );
}
