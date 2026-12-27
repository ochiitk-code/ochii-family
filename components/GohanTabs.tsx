import Link from "next/link";

export default function GohanTabs({ active }: { active: "menu" | "gacha" | "ask" | "wants" }) {
  const tab = (key: typeof active, href: string, label: string) => (
    <Link href={href} className={active === key ? "on" : ""} aria-current={active === key ? "page" : undefined}>{label}</Link>
  );
  return (
    <>
      <div className="page-head"><h1 className="title">ごはん</h1></div>
      <nav className="segment" aria-label="ごはんのメニュー">
        {tab("menu", "/gohan", "献立")}
        {tab("gacha", "/gohan/gacha", "ガチャ")}
        {tab("ask", "/gohan/ask", "AIに相談")}
        {tab("wants", "/wants", "食べたい")}
      </nav>
    </>
  );
}
