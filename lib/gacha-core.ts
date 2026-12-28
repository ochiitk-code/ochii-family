import { COMMON_DINNERS, normalizeName } from "./meal-core";

export type GachaSource = "want" | "old" | "std";
export type GachaResult = { spinId: string; title: string; source: GachaSource; tag: string; note: string };
export type GachaCandidate = { title: string; source: GachaSource; weight: number; tag: string; note: string; wantedFoodId: string | null };

export const GACHA_RECENT_DAYS = 3;
export const GACHA_OLD_DAYS = 14;

export const SOURCE_LABEL: Record<GachaSource, string> = { want: "食べたいリスト", old: "久しぶりの料理", std: "定番" };

/**
 * ガチャの中身を作る。
 * ・食べたいリスト（家で作るもの）…いいねが多いほど出やすい
 * ・2週間以上作っていない献立
 * ・定番メニュー
 * 直近3日（今日を含む）に決めた料理は出さない。同じ料理は1つにまとめる（食べたい＞久しぶり＞定番）。
 */
export function buildGachaPool(x: {
  today: string;
  wanted: { id: string; name: string; likes: number; requester: string | null }[];
  /** これまでに決めた料理・献立の記録（今日の分を含む） */
  pastMeals: { title: string; date: string }[];
  /** 出さない料理名（予定済みなど） */
  upcomingTitles: string[];
  daysBetween: (from: string, to: string) => number;
}): GachaCandidate[] {
  const excluded = new Set<string>(x.upcomingTitles.map(normalizeName));
  const last = new Map<string, { title: string; date: string }>();
  for (const m of x.pastMeals) {
    const k = normalizeName(m.title);
    if (!k) continue;
    const cur = last.get(k);
    if (!cur || cur.date < m.date) last.set(k, m);
  }
  for (const [k, m] of last) if (x.daysBetween(m.date, x.today) <= GACHA_RECENT_DAYS) excluded.add(k);

  const out = new Map<string, GachaCandidate>();
  const add = (c: GachaCandidate) => {
    const k = normalizeName(c.title);
    if (!k || excluded.has(k) || out.has(k)) return;
    out.set(k, c);
  };
  for (const w of x.wanted) {
    add({
      title: w.name,
      source: "want",
      weight: 3 + 2 * Math.max(0, w.likes),
      tag: w.requester ? `${w.requester}のリクエスト` : "食べたいリスト",
      note: w.likes > 0 ? `食べたいリストから。いいね ${w.likes}人` : "食べたいリストから",
      wantedFoodId: w.id,
    });
  }
  for (const m of last.values()) {
    const days = x.daysBetween(m.date, x.today);
    if (days < GACHA_OLD_DAYS) continue;
    add({ title: m.title, source: "old", weight: 2, tag: "久しぶり", note: `最後に食べたのは ${+m.date.slice(5, 7)}/${+m.date.slice(8)}（${days}日前）`, wantedFoodId: null });
  }
  for (const t of COMMON_DINNERS) add({ title: t, source: "std", weight: 1, tag: "定番", note: "落井家の定番メニューから", wantedFoodId: null });
  return [...out.values()];
}

/** 重みつきで1つ選ぶ。avoid（直前に出たもの）はほかに候補があれば避ける */
export function pickWeighted(pool: GachaCandidate[], rand: () => number = Math.random, avoid?: string | null): GachaCandidate | null {
  const list = avoid && pool.length > 1 ? pool.filter((c) => normalizeName(c.title) !== normalizeName(avoid)) : pool;
  const total = list.reduce((s, c) => s + c.weight, 0);
  if (!list.length || total <= 0) return null;
  let r = rand() * total;
  for (const c of list) {
    r -= c.weight;
    if (r < 0) return c;
  }
  return list[list.length - 1];
}
