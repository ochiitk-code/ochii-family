"use client";

import { useState } from "react";
import { STORE_CUSTOM, STORE_MAX } from "@/lib/shopping-core";

/** お店：スーパー／ドラッグストア／これまで入力したお店／その他、または名前を入力 */
export default function StorePicker({ recent }: { recent: string[] }) {
  const [value, setValue] = useState("super");
  return (
    <>
      <label className="sr-only" htmlFor="add-store">お店</label>
      <select id="add-store" name="store" className="select grow" value={value} onChange={(e) => setValue(e.target.value)}>
        <option value="super">スーパー</option>
        <option value="drug">ドラッグストア</option>
        {recent.map((r) => <option key={r} value={r}>{r}</option>)}
        <option value="other">その他</option>
        <option value={STORE_CUSTOM}>＋ お店の名前を入力</option>
      </select>
      {value === STORE_CUSTOM && (
        <>
          <label className="sr-only" htmlFor="add-store-custom">お店の名前</label>
          <input id="add-store-custom" name="storeCustom" className="input" style={{ flexBasis: "100%" }} placeholder="お店の名前（例：セブン、無印良品）" maxLength={STORE_MAX} autoFocus required />
        </>
      )}
    </>
  );
}
