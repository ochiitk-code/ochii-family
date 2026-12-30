/** 「牛乳 2本」「豚こま肉 300g」のような入力を品名と数量に分ける */
export function parseItemInput(raw: string): { name: string; quantity: string | null } {
  const s = raw.replace(/\s+/g, " ").trim();
  const m = s.match(/^(.+?)[ 　]+([0-9０-９]+[^ ]*|[一二三四五六七八九十]+[^ ]*)$/);
  if (m) return { name: m[1].trim(), quantity: m[2] };
  return { name: s, quantity: null };
}

export const STORE_LABEL: Record<string, string> = { super: "スーパー", drug: "ドラッグストア", other: "その他" };

export const PRESET_STORES = ["super", "drug"] as const;
export const STORE_CUSTOM = "__custom";
export const STORE_MAX = 20;

/** 表示名（スーパー・ドラッグストア・その他、それ以外は入力されたお店の名前） */
export function storeLabel(store: string): string {
  return STORE_LABEL[store] ?? store;
}

/** フォームの値から保存する値を決める。「お店の名前を入力」なら入力欄の値、空なら「その他」 */
export function resolveStore(selected: string, custom: string | null | undefined): string {
  const pick = (v: string) => {
    const s = v.normalize("NFKC").replace(/\s+/g, " ").trim().slice(0, STORE_MAX);
    if (!s) return "other";
    const preset = Object.entries(STORE_LABEL).find(([k, label]) => label === s || k === s);
    return preset ? preset[0] : s;
  };
  if (selected === STORE_CUSTOM) return pick(custom ?? "");
  return pick(selected);
}

/** 一覧の並び順：スーパー → ドラッグストア → 入力したお店（名前順） → その他 */
export function storeOrder(stores: string[]): string[] {
  const set = new Set(stores);
  const custom = [...set].filter((s) => !(s in STORE_LABEL)).sort((a, b) => a.localeCompare(b, "ja"));
  return [...PRESET_STORES.filter((s) => set.has(s)), ...custom, ...(set.has("other") ? ["other"] : [])];
}
