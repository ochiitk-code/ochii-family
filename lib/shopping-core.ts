/** 「牛乳 2本」「豚こま肉 300g」のような入力を品名と数量に分ける */
export function parseItemInput(raw: string): { name: string; quantity: string | null } {
  const s = raw.replace(/\s+/g, " ").trim();
  const m = s.match(/^(.+?)[ 　]+([0-9０-９]+[^ ]*|[一二三四五六七八九十]+[^ ]*)$/);
  if (m) return { name: m[1].trim(), quantity: m[2] };
  return { name: s, quantity: null };
}

export const STORE_LABEL: Record<string, string> = { super: "スーパー", drug: "ドラッグストア", other: "その他" };
