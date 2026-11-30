// 献立・クイズの純粋ロジック（テスト対象）
import { jstDate, jstStartOfDayIso } from "./time";

export type Slot = "breakfast" | "lunch" | "dinner";
export const SLOTS: Slot[] = ["breakfast", "lunch", "dinner"];
export const SLOT_LABEL: Record<Slot, string> = { breakfast: "朝", lunch: "昼", dinner: "夕" };

export type Ingredient = { name: string; amount: string };

export type Proposal = {
  title: string;
  sides: string;
  minutes: number;
  ingredients: Ingredient[];
  wantedFoodId: string | null;
};

/** クイズの締め切り：その日の日本時間18:00 */
export const QUIZ_CLOSE_HOUR = 18;
export function quizClosesAt(date: string): Date {
  return new Date(Date.parse(jstStartOfDayIso(date)) + QUIZ_CLOSE_HOUR * 3600000);
}
export function isQuizOpen(date: string, now = new Date()): boolean {
  return now < quizClosesAt(date);
}

/**
 * 夕食を伏せて表示するか：今日以降の夕食で、その日の締め切り前、見ている人が答えを知る人（登録・修正した人）でない
 */
export function isDinnerHidden(meal: { date: string; slot: Slot; created_by: number }, viewerId: number, knowerIds: number[] = [], now = new Date()): boolean {
  if (meal.slot !== "dinner") return false;
  if (meal.created_by === viewerId || knowerIds.includes(viewerId)) return false;
  if (meal.date < jstDate(now)) return false;
  return isQuizOpen(meal.date, now);
}

/** 料理名のゆれをそろえる（「豚の生姜焼き」と「豚の生姜焼き 」などを同じとみなす） */
export function normalizeName(s: string): string {
  return s.normalize("NFKC").replace(/[\s　・、。（）()]/g, "").toLowerCase();
}

/** 正解＋ひっかけ3つから、重複のない4択を作ってシャッフルする */
export function buildQuizChoices(correct: string, distractors: string[], fallback: string[], rand: () => number = Math.random) {
  const seen = new Set([normalizeName(correct)]);
  const picked: string[] = [];
  for (const d of [...distractors, ...shuffle(fallback, rand)]) {
    const n = normalizeName(d);
    if (!d.trim() || seen.has(n)) continue;
    seen.add(n);
    picked.push(d.trim().slice(0, 30));
    if (picked.length === 3) break;
  }
  const choices = shuffle([correct.trim().slice(0, 30), ...picked], rand);
  return { choices, correct: choices.indexOf(correct.trim().slice(0, 30)) };
}

function shuffle<T>(arr: T[], rand: () => number): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** AIが使えないときのひっかけ候補（定番の夕食） */
export const COMMON_DINNERS = [
  "カレーライス", "ハンバーグ", "唐揚げ", "豚の生姜焼き", "麻婆豆腐", "鮭の塩焼き", "肉じゃが", "餃子", "親子丼",
  "オムライス", "焼きそば", "すき焼き", "とんかつ", "回鍋肉", "鶏の照り焼き", "ぶりの照り焼き", "シチュー",
  "スパゲッティミートソース", "お好み焼き", "天ぷら", "豚汁定食", "チンジャオロース", "エビチリ", "グラタン",
];

const NUM = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
const STR = (v: unknown, max = 80) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** AIの返答（JSON）を検査して、使える形にそろえる。おかしなものは捨てる */
export function parseProposals(raw: unknown, wantedIds: Set<string>): { message: string; proposals: Proposal[] } {
  const obj = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const list = Array.isArray(obj.proposals) ? obj.proposals : [];
  const proposals: Proposal[] = [];
  for (const p of list) {
    if (proposals.length >= 3) break;
    if (!p || typeof p !== "object") continue;
    const r = p as Record<string, unknown>;
    const title = STR(r.title, 40);
    if (!title) continue;
    const ingredients = (Array.isArray(r.ingredients) ? r.ingredients : [])
      .map((i) => (i && typeof i === "object" ? { name: STR((i as Record<string, unknown>).name, 30), amount: STR((i as Record<string, unknown>).amount, 20) } : null))
      .filter((i): i is Ingredient => !!i && !!i.name)
      .slice(0, 20);
    const wid = STR(r.wanted_food_id, 40);
    proposals.push({
      title,
      sides: STR(r.sides, 80),
      minutes: Math.max(0, Math.min(240, Math.round(NUM(r.minutes, 0)))),
      ingredients,
      wantedFoodId: wid && wantedIds.has(wid) ? wid : null,
    });
  }
  return { message: STR(obj.message, 300), proposals };
}

/** 材料を買い物リストに足すとき：すでに未購入で入っている品は除く */
export function ingredientsToAdd(selected: Ingredient[], openItemNames: string[]): Ingredient[] {
  const have = new Set(openItemNames.map(normalizeName));
  const out: Ingredient[] = [];
  for (const i of selected) {
    const n = normalizeName(i.name);
    if (!n || have.has(n)) continue;
    have.add(n);
    out.push(i);
  }
  return out;
}

/** レシピサイトの検索ページ（料理名で検索）。AIにURLを作らせると存在しないページになりやすいので、検索リンクにする */
export function recipeLinks(title: string): { site: string; url: string }[] {
  const q = encodeURIComponent(title.normalize("NFKC").trim());
  return [
    { site: "クックパッド", url: `https://cookpad.com/jp/search/${q}` },
    { site: "クラシル", url: `https://www.kurashiru.com/search?query=${q}` },
    { site: "デリッシュキッチン", url: `https://delishkitchen.tv/search?q=${q}` },
  ];
}
