import { db, must } from "@/lib/db";
import { requireMember } from "@/lib/session";
import { getMembers, memberMap } from "@/lib/members";
import { getSettings } from "@/lib/settings";
import { STORE_LABEL, storeLabel, storeOrder } from "@/lib/shopping-core";
import StorePicker from "@/components/StorePicker";
import { jstDate, jstStartOfDayIso } from "@/lib/time";
import AutoRefresh from "@/components/AutoRefresh";
import AutoSubmitSelect from "@/components/AutoSubmitSelect";
import SubmitButton from "@/components/SubmitButton";
import { CheckIcon } from "@/components/Icons";
import { addItem, assignItem, deleteItem, quickAdd, toggleBought } from "./actions";

type Item = {
  id: string; name: string; quantity: string | null; memo: string | null; store: string;
  added_by: number; assignee_id: number | null; status: string; bought_by: number | null; bought_at: string | null;
};

export default async function ShoppingPage() {
  const me = await requireMember();
  const today = jstDate();
  const [members, s, open, boughtToday, history, pastStores] = await Promise.all([
    getMembers(),
    getSettings(),
    db().from("shopping_items").select("*").eq("status", "open").order("created_at").then((r) => must<Item[]>(r)),
    db().from("shopping_items").select("*").eq("status", "bought").gte("bought_at", jstStartOfDayIso(today)).order("bought_at", { ascending: false }).then((r) => must<Item[]>(r)),
    db().from("shopping_items").select("name").eq("status", "bought").gte("bought_at", new Date(Date.now() - 90 * 86400000).toISOString()).then((r) => must<{ name: string }[]>(r)),
    db().from("shopping_items").select("store").gte("created_at", new Date(Date.now() - 180 * 86400000).toISOString()).then((r) => must<{ store: string }[]>(r)),
  ]);
  // これまでに入力したお店（よく使う順に8件まで）
  const storeCounts = new Map<string, number>();
  pastStores.forEach((p) => { if (!(p.store in STORE_LABEL)) storeCounts.set(p.store, (storeCounts.get(p.store) ?? 0) + 1); });
  const recentStores = [...storeCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([n]) => n);
  const mm = memberMap(members);
  const openNames = new Set(open.map((i) => i.name));
  const counts = new Map<string, number>();
  history.forEach((h) => counts.set(h.name, (counts.get(h.name) ?? 0) + 1));
  const frequent = [...counts.entries()].filter(([n]) => !openNames.has(n)).sort((a, b) => b[1] - a[1]).slice(0, 6).map(([n]) => n);
  const groups = storeOrder(open.map((i) => i.store)).map((k) => ({ key: k, items: open.filter((i) => i.store === k) }));

  return (
    <main className="page">
      <AutoRefresh seconds={10} />
      <div className="page-head">
        <h1 className="title">買い物リスト</h1>
        <span className="small muted">残り{open.length}件</span>
      </div>

      <form action={addItem} className="stack" style={{ gap: 8 }}>
        <div className="row">
          <label htmlFor="add-item" className="sr-only">品目を追加</label>
          <input id="add-item" name="item" className="input grow" placeholder="品目を追加（例：牛乳 2本）" required maxLength={60} />
          <SubmitButton className="btn primary">追加</SubmitButton>
        </div>
        <div className="row wrap">
          <StorePicker recent={recentStores} />
          <label className="sr-only" htmlFor="add-assignee">買う人</label>
          <select id="add-assignee" name="assignee" className="select grow" defaultValue="">
            <option value="">買う人：未定</option>
            {members.map((m) => <option key={m.id} value={m.id}>買う人：{m.name}</option>)}
          </select>
        </div>
      </form>

      {frequent.length > 0 && (
        <div className="chips" style={{ alignItems: "center" }}>
          <span className="small muted">よく買う物</span>
          {frequent.map((n) => (
            <form key={n} action={quickAdd.bind(null, n)}><button className="chip">＋{n}</button></form>
          ))}
        </div>
      )}

      <section className="card soft" style={{ fontSize: 13, padding: "10px 14px" }}>
        <span>担当分を買ってきたら <strong style={{ color: "var(--accent)" }}>+{s.points_shopping}pt</strong>（1日1回）</span>
      </section>

      {groups.length === 0 && <p className="muted small" style={{ padding: "0 4px" }}>買う物はありません</p>}
      {groups.map((g) => (
        <section key={g.key} className="card tight" style={{ paddingTop: 10 }}>
          <h2 className="h3">{storeLabel(g.key)}</h2>
          {g.items.map((it) => {
            const adder = mm.get(it.added_by);
            return (
              <div key={it.id} className="item">
                <form action={toggleBought.bind(null, it.id)}>
                  <button className="toggle" aria-label={`「${it.name}」を購入済みにする`} />
                </form>
                <div className="stack grow" style={{ gap: 2 }}>
                  <span className="title-line">{it.name}{it.quantity ? ` ${it.quantity}` : ""}</span>
                  <span className="small muted">{adder?.name}が追加{it.memo ? `・メモ：${it.memo}` : ""}</span>
                </div>
                <form action={assignItem.bind(null, it.id)}>
                  <label className="sr-only" htmlFor={`as-${it.id}`}>買う人</label>
                  <AutoSubmitSelect id={`as-${it.id}`} name="assignee" defaultValue={it.assignee_id ?? ""} className="select" style={{ width: 92, minHeight: 36, fontSize: 13, padding: "0 6px", color: it.assignee_id ? mm.get(it.assignee_id)?.color_fg : "var(--muted)", fontWeight: 700 }}>
                    <option value="">未定</option>
                    {members.map((m) => <option key={m.id} value={m.id}>{m.name}</option>)}
                  </AutoSubmitSelect>
                </form>
                {(it.added_by === me.id || me.role === "admin") && (
                  <form action={deleteItem.bind(null, it.id)}>
                    <button className="link-btn" style={{ color: "var(--muted)" }} aria-label={`「${it.name}」を削除`}>×</button>
                  </form>
                )}
              </div>
            );
          })}
        </section>
      ))}

      {boughtToday.length > 0 && (
        <section className="stack" style={{ gap: 4, padding: "0 4px" }}>
          <h2 className="h3">購入済み（今日）</h2>
          {boughtToday.map((it) => (
            <div key={it.id} className="row small muted" style={{ minHeight: 36 }}>
              <form action={toggleBought.bind(null, it.id)}>
                <button className="toggle on" aria-label={`「${it.name}」を未購入に戻す`}><CheckIcon size={14} /></button>
              </form>
              <span style={{ textDecoration: "line-through" }}>{it.name}{it.quantity ? ` ${it.quantity}` : ""}</span>
              <span>（{mm.get(it.bought_by ?? 0)?.name}）</span>
            </div>
          ))}
        </section>
      )}
    </main>
  );
}
