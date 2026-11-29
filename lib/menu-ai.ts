import "server-only";
import { db, must } from "./db";
import { getSettings } from "./settings";
import { addDays, jstDate } from "./time";
import { AiError, generateJson, type ChatTurn } from "./gemini";
import { parseProposals, type Ingredient, type Proposal } from "./meal-core";

// 個人を特定する情報（名前・予定）はAIに送らない。家族構成は大まかな形だけ。
const FAMILY = "家族は5人（大人2人、高校2年生の女子、中学2年生の男子、小学6年生の男子）。日本の家庭料理が中心。";

/** 家族全体の1日の上限を確認してから1回分を記録する */
export async function useAiQuota(memberId: number, kind: "ask" | "quiz" | "ingredients") {
  const today = jstDate();
  const s = await getSettings();
  const { count } = await db().from("ai_usage").select("id", { count: "exact", head: true }).eq("date", today);
  if ((count ?? 0) >= s.ai_daily_limit) throw new AiError(`今日のAI相談は上限（家族で${s.ai_daily_limit}回）に達しました。明日また使えます。`);
  must(await db().from("ai_usage").insert({ date: today, member_id: memberId, kind }));
}

export async function remainingAiQuota(): Promise<number> {
  const s = await getSettings();
  const { count } = await db().from("ai_usage").select("id", { count: "exact", head: true }).eq("date", jstDate());
  return Math.max(0, s.ai_daily_limit - (count ?? 0));
}

async function context() {
  const today = jstDate();
  const [wanted, likes, recent, shopping] = await Promise.all([
    db().from("wanted_foods").select("id, name, kind").eq("status", "wanted").then((r) => must<{ id: string; name: string; kind: string }[]>(r)),
    db().from("wanted_food_likes").select("food_id").then((r) => must<{ food_id: string }[]>(r)),
    db().from("meals").select("date, slot, title").gte("date", addDays(today, -14)).lte("date", addDays(today, 7)).order("date").then((r) => must<{ date: string; slot: string; title: string }[]>(r)),
    db().from("shopping_items").select("name").eq("status", "open").then((r) => must<{ name: string }[]>(r)),
  ]);
  const likeCount = new Map<string, number>();
  likes.forEach((l) => likeCount.set(l.food_id, (likeCount.get(l.food_id) ?? 0) + 1));
  const wantedSorted = wanted.map((w) => ({ ...w, likes: likeCount.get(w.id) ?? 0 })).sort((a, b) => b.likes - a.likes);
  const KIND: Record<string, string> = { home: "家ごはん", eatout: "外食", snack: "おやつ" };
  const lines = [
    `今日は ${today}。`,
    FAMILY,
    "【家族の食べたいもの（賛成が多い順。id は提案に付けるときに使う）】",
    ...(wantedSorted.length ? wantedSorted.map((w) => `- id=${w.id} ${w.name}（${KIND[w.kind] ?? w.kind}、賛成${w.likes + 1}人）`) : ["- なし"]),
    "【最近と予定の献立（同じものが続かないように）】",
    ...(recent.length ? recent.map((m) => `- ${m.date} ${m.slot === "breakfast" ? "朝" : m.slot === "lunch" ? "昼" : "夕"}：${m.title}`) : ["- なし"]),
    "【買い物リストにあって、これから買う予定の物】",
    shopping.length ? shopping.map((s) => s.name).join("、") : "なし",
  ];
  return { text: lines.join("\n"), wantedIds: new Set(wanted.map((w) => w.id)) };
}

const PROPOSAL_SCHEMA = {
  type: "OBJECT",
  properties: {
    message: { type: "STRING", description: "提案の前に添える一言（2文以内）" },
    proposals: {
      type: "ARRAY",
      items: {
        type: "OBJECT",
        properties: {
          title: { type: "STRING", description: "主な料理の名前" },
          sides: { type: "STRING", description: "副菜・汁物など（なければ空）" },
          minutes: { type: "INTEGER", description: "調理時間の目安（分）" },
          ingredients: {
            type: "ARRAY",
            items: { type: "OBJECT", properties: { name: { type: "STRING" }, amount: { type: "STRING" } }, required: ["name", "amount"] },
          },
          wanted_food_id: { type: "STRING", nullable: true, description: "家族の食べたいものを叶える場合だけ、その id" },
        },
        required: ["title", "sides", "minutes", "ingredients"],
      },
    },
  },
  required: ["message", "proposals"],
};

/** 献立の相談：会話の流れ（history）と今回の入力から、3案を返す */
export async function askMenu(memberId: number, history: ChatTurn[], userText: string): Promise<{ message: string; proposals: Proposal[] }> {
  await useAiQuota(memberId, "ask");
  const ctx = await context();
  const system = [
    "あなたは家族の献立づくりを手伝うアシスタントです。必ず日本語で答えます。",
    "相談に合わせて、作りやすい献立をちょうど3案提案します。朝・昼・夕・お弁当のどれの相談かを読み取ってください。",
    "材料は5人分の分量で、家庭で手に入るものにします。調味料（塩・砂糖・しょうゆ・味噌・油など）は材料に含めません。",
    "家族の食べたいものに合う案があれば1案はそれにして、wanted_food_id にその id を入れます。合わなければ入れません。",
    "最近と同じ料理は避けます。アレルギーや苦手なものを言われたら必ず守ります。",
    "",
    ctx.text,
  ].join("\n");
  const turns: ChatTurn[] = [...history.slice(-8), { role: "user", text: userText.slice(0, 500) }];
  const raw = await generateJson({ system, turns, schema: PROPOSAL_SCHEMA });
  const result = parseProposals(raw, ctx.wantedIds);
  if (!result.proposals.length) throw new AiError("うまく提案を作れませんでした。言い方を変えてもう一度どうぞ。");
  return result;
}

/** クイズのひっかけ：正解と同じくらいありそうな、別の料理を3つ */
export async function quizDistractors(memberId: number, title: string): Promise<string[]> {
  await useAiQuota(memberId, "quiz");
  const raw = await generateJson<{ dishes?: unknown }>({
    system: "家庭の夕食当てクイズの選択肢を作ります。必ず日本語。正解とジャンルや手間が近く、家族が迷いそうな別の家庭料理を3つ挙げます。正解と同じ料理や言い換えは入れません。",
    turns: [{ role: "user", text: `正解の料理：${title}` }],
    schema: { type: "OBJECT", properties: { dishes: { type: "ARRAY", items: { type: "STRING" } } }, required: ["dishes"] },
    temperature: 1,
  });
  return Array.isArray(raw.dishes) ? raw.dishes.filter((d): d is string => typeof d === "string").slice(0, 5) : [];
}

/** 手入力した献立の材料（5人分）を出してもらう */
export async function mealIngredients(memberId: number, title: string, sides: string | null): Promise<Ingredient[]> {
  await useAiQuota(memberId, "ingredients");
  const raw = await generateJson<{ ingredients?: unknown }>({
    system: `${FAMILY}\n料理の材料を5人分の分量で挙げます。必ず日本語。調味料（塩・砂糖・しょうゆ・味噌・油など）は含めません。`,
    turns: [{ role: "user", text: `料理：${title}${sides ? `\n副菜など：${sides}` : ""}` }],
    schema: {
      type: "OBJECT",
      properties: { ingredients: { type: "ARRAY", items: { type: "OBJECT", properties: { name: { type: "STRING" }, amount: { type: "STRING" } }, required: ["name", "amount"] } } },
      required: ["ingredients"],
    },
    temperature: 0.3,
  });
  return parseProposals({ proposals: [{ title, ingredients: raw.ingredients }] }, new Set()).proposals[0]?.ingredients ?? [];
}
