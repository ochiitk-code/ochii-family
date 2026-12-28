import { requireMember } from "@/lib/session";
import { gachaLeft } from "@/lib/gacha";
import GohanTabs from "@/components/GohanTabs";
import GachaMachine from "@/components/GachaMachine";

export default async function GachaPage() {
  await requireMember();
  const left = await gachaLeft();
  return (
    <main className="page">
      <GohanTabs active="gacha" />
      <GachaMachine initialLeft={left} />
    </main>
  );
}
