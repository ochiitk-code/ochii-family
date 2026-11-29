/** 全角・半角のゆれと前後の空白をそろえる（かな入力で全角英数字になっても同じ合言葉として扱う） */
export function normalizePassphrase(s: string) {
  return s.normalize("NFKC").trim();
}
