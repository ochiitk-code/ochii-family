import "server-only";
import { db, must } from "./db";
import { getSettings } from "./settings";
import { addPoints, hasPointsToday } from "./points";
import { jstDate } from "./time";
import { AiError } from "./gemini";
import { quizDistractors } from "./menu-ai";
import { buildQuizChoices, COMMON_DINNERS, isQuizOpen, normalizeName, type Ingredient, type Slot } from "./meal-core";

export type Meal = {
  id: string;
  date: string;
  slot: Slot;
  title: string;
  sides: string | null;
  ingredients: Ingredient[];
  memo: string | null;
  created_by: number;
  wanted_food_id: string | null;
};

export type Quiz = { date: string; meal_id: string; choices: string[]; correct: number; knower_ids: number[]; settled: boolean };

export async function listMeals(from: string, to: string): Promise<Meal[]> {
  return must(await db().from("meals").select("*").gte("date", from).lte("date", to).order("date"));
}

export async function getMeal(id: string): Promise<Meal | null> {
  const { data } = await db().from("meals").select("*").eq("id", id).maybeSingle();
  return (data as Meal) ?? null;
}

export type MealInput = { date: string; slot: Slot; title: string; sides: string | null; memo: string | null; wantedFoodId: string | null; ingredients?: Ingredient[] };

/** 献立を登録・上書きする。登録した人に1日1回ポイント。今日以降の夕食ならクイズを用意 */
export async function saveMeal(input: MealInput, memberId: number): Promise<Meal> {
  const existing = must<Meal | null>(await db().from("meals").select("*").eq("date", input.date).eq("slot", input.slot).maybeSingle());
  const row = {
    date: input.date,
    slot: input.slot,
    title: input.title.slice(0, 40),
    sides: input.sides?.slice(0, 80) || null,
    memo: input.memo?.slice(0, 200) || null,
    wanted_food_id: input.wantedFoodId,
    ingredients: input.ingredients ?? existing?.ingredients ?? [],
    updated_at: new Date().toISOString(),
  };
  const meal = existing
    ? must<Meal>(await db().from("meals").update(row).eq("id", existing.id).select("*").single())
    : must<Meal>(await db().from("meals").insert({ ...row, created_by: memberId }).select("*").single());

  if (!existing && !(await hasPointsToday(memberId, "meal"))) {
    const s = await getSettings();
    await addPoints(memberId, s.points_meal, "meal", `献立を登録：${meal.title}`, meal.id);
  }
  if (meal.slot === "dinner") await ensureQuiz(meal, existing?.title ?? null, memberId);
  return meal;
}

/** 夕食のクイズを用意する（料理名が変わったら作り直し、回答はリセット） */
async function ensureQuiz(meal: Meal, oldTitle: string | null, editorId: number) {
  if (meal.date < jstDate() || !isQuizOpen(meal.date)) return;
  const current = must<Quiz | null>(await db().from("meal_quizzes").select("*").eq("date", meal.date).maybeSingle());
  if (current && oldTitle && normalizeName(oldTitle) === normalizeName(meal.title)) {
    // 料理名はそのまま：直した人も答えを見たので不参加にする
    if (!current.knower_ids.includes(editorId)) {
      must(await db().from("meal_quizzes").update({ knower_ids: [...current.knower_ids, editorId] }).eq("date", meal.date));
      must(await db().from("meal_quiz_answers").delete().eq("quiz_date", meal.date).eq("member_id", editorId));
    }
    return;
  }

  let distractors: string[] = [];
  try {
    distractors = await quizDistractors(editorId, meal.title);
  } catch (e) {
    if (!(e instanceof AiError)) console.error(e);
  }
  const past = must<{ title: string }[]>(await db().from("meals").select("title").eq("slot", "dinner").neq("id", meal.id).limit(50));
  const { choices, correct } = buildQuizChoices(meal.title, distractors, [...past.map((p) => p.title), ...COMMON_DINNERS]);
  if (current) must(await db().from("meal_quiz_answers").delete().eq("quiz_date", meal.date));
  const knowers = Array.from(new Set([meal.created_by, editorId]));
  must(
    await db()
      .from("meal_quizzes")
      .upsert({ date: meal.date, meal_id: meal.id, choices, correct, knower_ids: knowers, settled: false }, { onConflict: "date" }),
  );
}

/** クイズ中の夕食の中身を見てよい人か（登録・修正した人） */
export async function canSeeDinner(date: string, memberId: number): Promise<boolean> {
  if (!isQuizOpen(date) || date < jstDate()) return true;
  const quiz = must<Quiz | null>(await db().from("meal_quizzes").select("*").eq("date", date).maybeSingle());
  return !quiz || quiz.knower_ids.includes(memberId);
}

export async function deleteMeal(id: string) {
  must(await db().from("meals").delete().eq("id", id));
}

export async function getQuiz(date: string) {
  const quiz = must<Quiz | null>(await db().from("meal_quizzes").select("*").eq("date", date).maybeSingle());
  if (!quiz) return null;
  const answers = must<{ member_id: number; choice: number }[]>(await db().from("meal_quiz_answers").select("member_id, choice").eq("quiz_date", date));
  return { ...quiz, answers };
}

export async function answerQuiz(date: string, memberId: number, choice: number) {
  const quiz = must<Quiz | null>(await db().from("meal_quizzes").select("*").eq("date", date).maybeSingle());
  if (!quiz || quiz.settled || !isQuizOpen(date)) throw new Error("このクイズは締め切りました");
  if (quiz.knower_ids.includes(memberId)) throw new Error("夕食を決めた人は答えを知っているので参加できません");
  if (!(choice >= 0 && choice < quiz.choices.length)) throw new Error("選択肢を選んでください");
  must(await db().from("meal_quiz_answers").upsert({ quiz_date: date, member_id: memberId, choice, created_at: new Date().toISOString() }, { onConflict: "quiz_date,member_id" }));
}

/** 答え合わせ：正解者にポイント（夜20:00に実行）。結果を返す */
export async function settleQuiz(date: string): Promise<{ answer: string; winners: number[] } | null> {
  const quiz = await getQuiz(date);
  if (!quiz) return null;
  const winners = quiz.answers.filter((a) => a.choice === quiz.correct).map((a) => a.member_id);
  if (!quiz.settled) {
    const res = must<{ date: string }[]>(await db().from("meal_quizzes").update({ settled: true }).eq("date", date).eq("settled", false).select("date"));
    if (res.length) {
      const s = await getSettings();
      for (const m of winners) await addPoints(m, s.points_quiz, "quiz", `夕食当てクイズ正解：${quiz.choices[quiz.correct]}`, date);
    }
  }
  return { answer: quiz.choices[quiz.correct], winners };
}

/** 食べたいものから選んだ献立は、その日の夜に「食べた！」にしてリクエストした人にポイント */
export async function settleWantedFoods(date: string) {
  const meals = must<{ wanted_food_id: string | null }[]>(await db().from("meals").select("wanted_food_id").eq("date", date).not("wanted_food_id", "is", null));
  const s = await getSettings();
  for (const m of meals) {
    const res = must<{ id: string; name: string; created_by: number }[]>(
      await db().from("wanted_foods").update({ status: "eaten", eaten_at: new Date().toISOString() }).eq("id", m.wanted_food_id!).eq("status", "wanted").select("id, name, created_by"),
    );
    for (const f of res) await addPoints(f.created_by, s.points_wanted, "wanted", `リクエストが叶った：${f.name}`, f.id);
  }
}
