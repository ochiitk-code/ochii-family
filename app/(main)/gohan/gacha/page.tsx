import { requireMember } from "@/lib/session";
import { filledSlots, gachaLeft } from "@/lib/gacha";
import { addDays, jstDate } from "@/lib/time";
import type { Slot } from "@/lib/meal-core";
import GohanTabs from "@/components/GohanTabs";
import GachaMachine from "@/components/GachaMachine";

export default async function GachaPage() {
  await requireMember();
  const today = jstDate();
  const [left, filled] = await Promise.all([gachaLeft(today), filledSlots(today, 7)]);
  const wd = ["日", "月", "火", "水", "木", "金", "土"];
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = addDays(today, i);
    const w = wd[new Date(`${d}T00:00:00Z`).getUTCDay()];
    const label = i === 0 ? "今日" : i === 1 ? "明日" : `${+d.slice(5, 7)}/${+d.slice(8)}（${w}）`;
    return { date: d, label, filled: (filled[d] ?? []) as Slot[] };
  });
  return (
    <main className="page">
      <GohanTabs active="gacha" />
      <GachaMachine initialLeft={left} days={days} />
    </main>
  );
}
