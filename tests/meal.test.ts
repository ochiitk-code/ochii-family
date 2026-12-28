import { describe, expect, it } from "vitest";
import { ingredientsToAdd, parseProposals } from "@/lib/meal-core";
import { buildEveningPush, buildMorningMessage } from "@/lib/notify-core";
import type { Member } from "@/lib/types";

const M = (id: number, name: string): Member => ({ id, name, short_name: name[0], role: "member", color: "", color_bg: "", color_fg: "", sort: id, notify_evening: true });
const members = [M(1, "隆之"), M(2, "麻紀"), M(3, "優")];

describe("AI提案と材料", () => {
  it("おかしな返答は捨て、存在しない食べたいものIDは無視する", () => {
    const r = parseProposals({ message: "どうぞ", proposals: [{ title: "親子丼", minutes: 25, ingredients: [{ name: "鶏もも", amount: "500g" }, { name: "" }], wanted_food_id: "x" }, { title: "" }, "bad", { title: "唐揚げ", wanted_food_id: "w1" }] }, new Set(["w1"]));
    expect(r.proposals.map((p) => p.title)).toEqual(["親子丼", "唐揚げ"]);
    expect(r.proposals[0].ingredients).toHaveLength(1);
    expect(r.proposals[0].wantedFoodId).toBeNull();
    expect(r.proposals[1].wantedFoodId).toBe("w1");
  });
  it("買い物リストにある品は足さない", () => {
    expect(ingredientsToAdd([{ name: "キャベツ", amount: "1玉" }, { name: "豚こま", amount: "400g" }, { name: "豚こま", amount: "" }], ["ｷｬﾍﾞﾂ"]).map((i) => i.name)).toEqual(["豚こま"]);
  });
});

describe("通知にごはん欄・クイズは出さない", () => {
  const base = { date: "2026-12-01", weather: null, members, schedule: [], todos: [], shopping: { count: 0, assigneeIds: [] }, weekTop: null, quote: null, appUrl: "https://x" };
  it("朝のLINEに「今日のごはん」がない", () => {
    expect(buildMorningMessage(base)).not.toContain("今日のごはん");
  });
  it("夜の通知にクイズ・夕食未定がない", () => {
    const p = buildEveningPush({ tomorrow: "2026-12-02", memberCount: 3, schedule: [], openTodos: [], todayMvp: null, member: members[2] });
    expect(p.body).not.toContain("クイズ");
    expect(p.body).not.toContain("夕食");
  });
});

import { toBlocks } from "@/lib/weather";
describe("天気の6時間ごとまとめ", () => {
  it("6時間ごとに一番悪い天気を代表にする", () => {
    const codes = [0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 2, 2, 61, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0];
    const rain = Array.from({ length: 24 }, (_, i) => (i === 12 ? 70 : 10));
    const b = toBlocks(codes, rain);
    expect(b.map((x) => x.icon)).toEqual(["☀️", "☁️", "☔", "☀️"]);
    expect(b[2].rainChance).toBe(70);
  });
});

describe("朝のLINEの天気", () => {
  it("6時間ごとのマークを並べる", () => {
    const codes = [0, 0, 0, 1, 1, 1, 2, 2, 3, 3, 2, 2, 61, 3, 3, 3, 3, 3, 0, 0, 0, 0, 0, 0];
    const rain = Array.from({ length: 24 }, (_, i) => (i === 12 ? 70 : 10));
    const t = buildMorningMessage({ date: "2026-12-01", weather: { label: "雨", max: 13, min: 4, rainChance: 70, blocks: toBlocks(codes, rain) }, members, schedule: [], todos: [], shopping: { count: 0, assigneeIds: [] }, weekTop: null, quote: null, appUrl: "https://x" });
    expect(t).toContain("🌤 小金井 13℃／4℃（降水確率70%）");
    expect(t).toContain("0-6時☀️ 6-12時☁️ 12-18時☔ 18-24時☀️");
  });
});

import { recipeLinks } from "@/lib/meal-core";
describe("レシピリンク", () => {
  it("料理名で各サイトの検索ページを作る", () => {
    const l = recipeLinks("豚の生姜焼き");
    expect(l.map((x) => x.site)).toEqual(["クックパッド", "クラシル", "デリッシュキッチン"]);
    expect(l[1].url).toBe("https://www.kurashiru.com/search?query=%E8%B1%9A%E3%81%AE%E7%94%9F%E5%A7%9C%E7%84%BC%E3%81%8D");
  });
});

import { buildGachaPool, pickWeighted } from "@/lib/gacha-core";
import { daysBetween } from "@/lib/time";
describe("ごはんガチャ", () => {
  const base = {
    today: "2026-12-28",
    wanted: [
      { id: "w1", name: "手巻き寿司", likes: 3, requester: "陽" },
      { id: "w2", name: "ハンバーグ", likes: 0, requester: "翔" },
    ],
    pastMeals: [
      { title: "鮭のちゃんちゃん焼き", date: "2026-11-04" },
      { title: "カレーライス", date: "2026-12-26" },
      { title: "親子丼", date: "2026-12-20" },
    ],
    upcomingTitles: ["餃子"],
    daysBetween,
  };
  it("直近3日に食べた料理と、この先に決まっている料理は入らない", () => {
    const pool = buildGachaPool(base);
    const titles = pool.map((p) => p.title);
    expect(titles).not.toContain("カレーライス");
    expect(titles).not.toContain("餃子");
    expect(titles).toContain("親子丼");
  });
  it("食べたいリストはいいねが多いほど重く、2週間以上前の献立は「久しぶり」", () => {
    const pool = buildGachaPool(base);
    const w1 = pool.find((p) => p.title === "手巻き寿司")!;
    expect(w1.source).toBe("want");
    expect(w1.tag).toBe("陽のリクエスト");
    expect(w1.weight).toBeGreaterThan(pool.find((p) => p.title === "ハンバーグ")!.weight);
    const old = pool.find((p) => p.title === "鮭のちゃんちゃん焼き")!;
    expect(old.source).toBe("old");
    expect(old.note).toContain("54日前");
    // 親子丼は8日前なので久しぶりではなく定番として入る
    expect(pool.find((p) => p.title === "親子丼")!.source).toBe("std");
    // ハンバーグは定番にもあるが、食べたいリストのほうが優先される
    expect(pool.filter((p) => p.title === "ハンバーグ")).toHaveLength(1);
  });
  it("重みどおりに選び、直前に出たものは避ける", () => {
    const pool = [
      { title: "A", source: "std" as const, weight: 1, tag: "", note: "", wantedFoodId: null },
      { title: "B", source: "want" as const, weight: 3, tag: "", note: "", wantedFoodId: null },
    ];
    expect(pickWeighted(pool, () => 0.1)!.title).toBe("A");
    expect(pickWeighted(pool, () => 0.5)!.title).toBe("B");
    expect(pickWeighted(pool, () => 0.1, "A")!.title).toBe("B");
    expect(pickWeighted([], () => 0.5)).toBeNull();
  });
});
