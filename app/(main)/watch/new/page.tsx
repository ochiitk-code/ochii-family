import Link from "next/link";
import { requireMember } from "@/lib/session";
import { tmdbConfigured } from "@/lib/tmdb";
import WatchAddForm from "@/components/WatchAddForm";

export default async function WatchNewPage() {
  await requireMember();
  return (
    <main className="page">
      <div className="page-head">
        <h1 className="title">みたいを追加</h1>
        <Link href="/watch" className="small">戻る</Link>
      </div>
      <WatchAddForm searchEnabled={tmdbConfigured()} />
    </main>
  );
}
