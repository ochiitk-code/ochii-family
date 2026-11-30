import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { remainingAiQuota } from "@/lib/menu-ai";
import { geminiConfigured } from "@/lib/gemini";
import { jstDate } from "@/lib/time";
import GohanTabs from "@/components/GohanTabs";
import MenuChat from "@/components/MenuChat";

// AIの呼び出しを含むので長めに待つ
export const maxDuration = 60;

export default async function AskPage() {
  const me = await requireMember();
  const [remaining, wanted, open] = await Promise.all([
    remainingAiQuota(),
    db().from("wanted_foods").select("id, name").eq("status", "wanted").then((r) => must<{ id: string; name: string }[]>(r)),
    db().from("shopping_items").select("name").eq("status", "open").then((r) => must<{ name: string }[]>(r)),
  ]);
  return (
    <main className="page">
      <GohanTabs active="ask" />
      <MenuChat
        memberId={me.id}
        today={jstDate()}
        initialRemaining={remaining}
        wantedNames={Object.fromEntries(wanted.map((w) => [w.id, `「${w.name}」`]))}
        openNames={open.map((o) => o.name)}
        configured={geminiConfigured()}
      />
    </main>
  );
}
