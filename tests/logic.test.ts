import { describe, expect, it } from "vitest";
import { addDays, formatMD, jstDate, jstTime, mondayOf, weekdayOf } from "@/lib/time";
import { expandAppEvents, expandGoogleEvents, filterByMember, sortSchedule } from "@/lib/schedule-core";
import { defaultTodoPoints, rankMembers } from "@/lib/points-core";
import { parseItemInput } from "@/lib/shopping-core";
import { toRow } from "@/lib/google-core";
import { buildEveningPush, buildMorningMessage } from "@/lib/notify-core";
import type { AppEvent, GoogleEventRow, Member, Todo } from "@/lib/types";

const members: Member[] = [
  { id: 1, name: "隆之", short_name: "隆", role: "admin", color: "#6B7280", color_bg: "", color_fg: "", sort: 1, notify_evening: true },
  { id: 2, name: "麻紀", short_name: "麻", role: "admin", color: "#DC2626", color_bg: "", color_fg: "", sort: 2, notify_evening: true },
  { id: 3, name: "優", short_name: "優", role: "member", color: "#EC4899", color_bg: "", color_fg: "", sort: 3, notify_evening: true },
  { id: 4, name: "陽", short_name: "陽", role: "member", color: "#16A34A", color_bg: "", color_fg: "", sort: 4, notify_evening: true },
  { id: 5, name: "翔", short_name: "翔", role: "member", color: "#1E3A8A", color_bg: "", color_fg: "", sort: 5, notify_evening: true },
];

const ev = (p: Partial<AppEvent>): AppEvent => ({
  id: "e1", title: "塾", start_date: "2026-12-01", start_time: "17:00:00", end_time: null, all_day: false,
  member_ids: [3], items: null, memo: null, recurrence: "none", recurrence_until: null, created_by: 1, ...p,
});

describe("日付（日本時間）", () => {
  it("UTC 21:45 は日本時間の翌日 6:45", () => {
    const d = new Date("2026-11-30T21:45:00Z");
    expect(jstDate(d)).toBe("2026-12-01");
    expect(jstTime(d)).toBe("06:45");
  });
  it("表示と週の計算", () => {
    expect(formatMD("2026-12-01")).toBe("12/1（火）");
    expect(mondayOf("2026-12-06")).toBe("2026-11-30"); // 日曜→その週の月曜
    expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
    expect(weekdayOf("2026-12-05")).toBe(6);
  });
});

describe("予定の展開", () => {
  it("毎週の予定は同じ曜日だけに出る", () => {
    const items = expandAppEvents([ev({ recurrence: "weekly" })], "2026-11-30", "2026-12-20");
    expect(items.map((i) => i.date)).toEqual(["2026-12-01", "2026-12-08", "2026-12-15"]);
  });
  it("繰り返しの終了日で止まる", () => {
    const items = expandAppEvents([ev({ recurrence: "daily", recurrence_until: "2026-12-03" })], "2026-12-01", "2026-12-10");
    expect(items).toHaveLength(3);
  });
  it("Googleの同じ予定（共有カレンダー）は1件にまとめ、メンバーを合算", () => {
    const base: GoogleEventRow = {
      id: "g1", source_id: "s1", google_event_id: "x", ical_uid: "uid-1", title: "祖父母宅で昼食", all_day: false,
      start_at: "2026-12-05T03:00:00Z", end_at: "2026-12-05T05:00:00Z", start_date: "2026-12-05", end_date: "2026-12-05", location: null, items: null, memo: null,
    };
    const rows = [base, { ...base, id: "g2", source_id: "s2", google_event_id: "y" }];
    const items = expandGoogleEvents(rows, new Map([["s1", [1]], ["s2", [2]]]), "2026-12-01", "2026-12-07");
    expect(items).toHaveLength(1);
    expect(items[0].memberIds).toEqual([1, 2]);
    expect(items[0].startTime).toBe("12:00");
  });
  it("Googleの終日予定（2日間）は両日に出る", () => {
    const row = toRow("s1", { id: "a", summary: "合宿", start: { date: "2026-12-05" }, end: { date: "2026-12-07" } })!;
    const items = expandGoogleEvents([{ ...row, id: "g", items: null, memo: null }], new Map([["s1", [3]]]), "2026-12-01", "2026-12-10");
    expect(items.map((i) => i.date)).toEqual(["2026-12-05", "2026-12-06"]);
  });
  it("0:00に終わる予定は翌日に出ない", () => {
    const row = toRow("s1", { id: "b", summary: "飲み会", start: { dateTime: "2026-12-04T21:00:00+09:00" }, end: { dateTime: "2026-12-05T00:00:00+09:00" } })!;
    expect(row.end_date).toBe("2026-12-04");
  });
  it("メンバーで絞り込むと、家族全員の予定（対象なし）は残る", () => {
    const items = sortSchedule([
      ...expandAppEvents([ev({ id: "a", member_ids: [3] }), ev({ id: "b", member_ids: [], all_day: true }), ev({ id: "c", member_ids: [4] })], "2026-12-01", "2026-12-01"),
    ]);
    expect(filterByMember(items, 3).map((i) => i.refId)).toEqual(["b", "a"]);
  });
});

describe("ポイント", () => {
  const s = { points_request: 10, points_self: 2 };
  it("頼まれたToDoは10pt、自分用は2pt", () => {
    expect(defaultTodoPoints(2, 4, s)).toBe(10);
    expect(defaultTodoPoints(4, 4, s)).toBe(2);
  });
  it("ランキングは同点同順位", () => {
    const logs = [
      { member_id: 2, points: 20, created_at: "2026-12-01T01:00:00.000Z" },
      { member_id: 4, points: 20, created_at: "2026-12-01T02:00:00.000Z" },
      { member_id: 1, points: 5, created_at: "2026-12-01T03:00:00.000Z" },
      { member_id: 1, points: 50, created_at: "2026-11-20T03:00:00.000Z" }, // 期間外
    ];
    const r = rankMembers([1, 2, 3, 4, 5], logs, "2026-11-29T15:00:00.000Z", "2026-12-06T15:00:00.000Z");
    expect(r.slice(0, 3)).toEqual([
      { memberId: 2, points: 20, rank: 1 },
      { memberId: 4, points: 20, rank: 1 },
      { memberId: 1, points: 5, rank: 3 },
    ]);
  });
});

describe("買い物の入力", () => {
  it("品名と数量を分ける", () => {
    expect(parseItemInput("牛乳 2本")).toEqual({ name: "牛乳", quantity: "2本" });
    expect(parseItemInput("豚こま肉　300g")).toEqual({ name: "豚こま肉", quantity: "300g" });
    expect(parseItemInput("洗濯洗剤（詰め替え）")).toEqual({ name: "洗濯洗剤（詰め替え）", quantity: null });
  });
});

describe("通知の文面", () => {
  const schedule = sortSchedule(
    expandAppEvents(
      [
        ev({ id: "1", title: "朝練", start_time: "07:30:00", member_ids: [3] }),
        ev({ id: "2", title: "塾", member_ids: [3] }),
        ev({ id: "3", title: "書写", all_day: true, member_ids: [5], items: "習字道具" }),
        ev({ id: "4", title: "祖父母宅で昼食", start_time: "12:00:00", member_ids: [1, 2, 3, 4, 5] }),
      ],
      "2026-12-01",
      "2026-12-01",
    ),
  );
  const todos: Todo[] = [
    { id: "t", title: "ゴミ出し", assignee_id: 4, created_by: 2, due_date: "2026-12-01", points: 10, status: "open", completed_at: null, created_at: "" },
  ];

  it("朝のLINE通知に必要な項目が入る", () => {
    const text = buildMorningMessage({
      date: "2026-12-01",
      weather: { label: "晴れ", max: 13, min: 4, rainChance: 10, blocks: [] },
      members,
      schedule,
      todos,
      shopping: { count: 4, assigneeIds: [4, 4] },
      weekTop: { memberId: 2, points: 45 },
      quote: { body: "笑う門には福来る", source: "ことわざ" },
      appUrl: "https://example.com",
    });
    expect(text).toContain("☀️ おはよう！12/1（火）の落井家");
    expect(text).toContain("小金井 晴れ 13℃／4℃");
    expect(text).toContain("・家族 12:00 祖父母宅で昼食");
    expect(text).toContain("・優 07:30 朝練／17:00 塾");
    expect(text).toContain("・翔 書写");
    expect(text).toContain("　持ち物：習字道具");
    expect(text).toContain("・陽 ゴミ出し（10pt）");
    expect(text).toContain("🛒 買い物リスト 4件（担当：陽）");
    expect(text).toContain("👑 今週のトップ：麻紀 45pt");
    expect(text).toContain("「笑う門には福来る」（ことわざ）");
  });

  it("夜の通知はその人に関係する分だけ", () => {
    const p = buildEveningPush({ tomorrow: "2026-12-01", member: members[2], memberCount: 5, schedule, openTodos: todos, todayMvp: { name: "陽", points: 20 } });
    expect(p.body).toBe("明日12/1（火）は予定3件。今日のMVPは陽（+20pt）");
    const sho = buildEveningPush({ tomorrow: "2026-12-01", member: members[4], memberCount: 5, schedule, openTodos: todos, todayMvp: null });
    expect(sho.body).toBe("明日12/1（火）は予定2件・持ち物1件。");
  });
});

describe("合言葉の正規化", async () => {
  const { normalizePassphrase } = await import("@/lib/auth-core");
  it("全角英数字・前後の空白をそろえ、かなはそのまま", () => {
    expect(normalizePassphrase("ＡＢＣ１２３ ")).toBe("ABC123");
    expect(normalizePassphrase("おちいけ")).toBe("おちいけ");
  });
});

import { resolveStore, storeLabel, storeOrder } from "@/lib/shopping-core";
describe("買い物のお店", () => {
  it("選んだお店と入力したお店名を保存する値にそろえる", () => {
    expect(resolveStore("drug", null)).toBe("drug");
    expect(resolveStore("__custom", "  セブン ")).toBe("セブン");
    expect(resolveStore("__custom", "ドラッグストア")).toBe("drug");
    expect(resolveStore("__custom", "")).toBe("other");
    expect(resolveStore("無印良品", null)).toBe("無印良品");
    expect(resolveStore("__custom", "ａｂｃ".repeat(10))).toHaveLength(20);
  });
  it("表示名と並び順", () => {
    expect(storeLabel("super")).toBe("スーパー");
    expect(storeLabel("セブン")).toBe("セブン");
    expect(storeOrder(["other", "無印良品", "drug", "セブン", "super", "drug"])).toEqual(["super", "drug", "セブン", "無印良品", "other"]);
  });
});

import { averageStars, normalizeTitle, parseJpProviders, parseTmdbSearch, posterUrl } from "@/lib/watch-core";
describe("みたいリスト", () => {
  it("TMDBの検索結果：人物を除き、アニメ・映画・ドラマを見分ける", () => {
    const hits = parseTmdbSearch({ results: [
      { media_type: "movie", id: 129, title: "千と千尋の神隠し", release_date: "2001-07-20", poster_path: "/a.jpg", genre_ids: [16, 10751] },
      { media_type: "person", id: 1, name: "宮崎駿" },
      { media_type: "tv", id: 2, name: "VIVANT", first_air_date: "2023-07-16", poster_path: null, genre_ids: [18] },
      { media_type: "movie", id: 3, title: "ある映画", release_date: "", genre_ids: [28] },
    ] });
    expect(hits.map((h) => [h.title, h.kind, h.year])).toEqual([["千と千尋の神隠し", "anime", "2001"], ["VIVANT", "drama", "2023"], ["ある映画", "movie", null]]);
  });
  it("日本の見放題サービスを優先順に（重複・Amazon Channelをまとめる）", () => {
    const p = parseJpProviders({ results: { JP: {
      flatrate: [{ provider_name: "U-NEXT", display_priority: 3 }, { provider_name: "Netflix", display_priority: 1 }, { provider_name: "Netflix", display_priority: 1 }],
      rent: [{ provider_name: "Apple TV", display_priority: 2 }],
    }, US: { flatrate: [{ provider_name: "Hulu" }] } } });
    expect(p).toEqual(["Netflix", "U-NEXT"]);
    expect(parseJpProviders({ results: {} })).toEqual([]);
  });
  it("作品名のゆれ・画像URL・平均★", () => {
    expect(normalizeTitle("SPY×FAMILY ")).toBe(normalizeTitle("ＳＰＹ×ＦＡＭＩＬＹ"));
    expect(posterUrl("/abc.jpg", "w92")).toBe("https://image.tmdb.org/t/p/w92/abc.jpg");
    expect(posterUrl("https://evil/x.jpg")).toBeNull();
    expect(averageStars([5, 4, 4])).toBe("4.3");
    expect(averageStars([])).toBeNull();
  });
});
