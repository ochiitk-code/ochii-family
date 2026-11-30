"use client";

import { useEffect, useState, useTransition } from "react";
import { askAction, decideProposalAction } from "@/app/(main)/gohan/actions";
import { recipeLinks, type Proposal, type Slot } from "@/lib/meal-core";
import IngredientPicker from "./IngredientPicker";

type Msg = { role: "user" | "model"; text: string; proposals?: Proposal[] };
const SLOT_OPTIONS: [Slot, string][] = [["breakfast", "朝"], ["lunch", "昼"], ["dinner", "夕"]];

function ProposalCard({ p, idx, open, onOpen, today, wantedNames, openNames }: { p: Proposal; idx: number; open: boolean; onOpen: () => void; today: string; wantedNames: Record<string, string>; openNames: string[] }) {
  const [date, setDate] = useState(today);
  const [slot, setSlot] = useState<Slot>("dinner");
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const num = "①②③"[idx] ?? "";
  return (
    <article className="card" style={{ gap: 8, border: open ? "2px solid var(--accent)" : undefined }}>
      <button type="button" onClick={onOpen} className="row between" style={{ border: 0, background: "none", padding: 0, textAlign: "left", cursor: "pointer" }} aria-expanded={open}>
        <div className="stack" style={{ gap: 2 }}>
          <strong style={{ fontSize: 16 }}>{num} {p.title}</strong>
          {p.wantedFoodId && wantedNames[p.wantedFoodId] && <span className="tag" style={{ background: "#FCE7F3", color: "#9D174D", alignSelf: "flex-start" }}>{wantedNames[p.wantedFoodId]}を叶える</span>}
        </div>
        <span className="small muted">{p.minutes ? `${p.minutes}分` : ""}{open ? "" : "　開く"}</span>
      </button>
      {open && (
        <>
          {p.sides && <span className="small muted">副菜など：{p.sides}</span>}
          <div className="row wrap" style={{ gap: 6, alignItems: "center" }}>
            <span className="small muted">レシピを探す：</span>
            {recipeLinks(p.title).map((l) => (
              <a key={l.site} href={l.url} target="_blank" rel="noopener noreferrer" className="chip">{l.site}</a>
            ))}
          </div>
          {p.ingredients.length > 0 && <IngredientPicker title={p.title} ingredients={p.ingredients} openNames={openNames} />}
          <div className="row wrap" style={{ gap: 8, alignItems: "flex-end" }}>
            <div className="field" style={{ flex: "1 1 140px" }}>
              <label className="label" htmlFor={`d-${idx}`}>いつ食べる？</label>
              <input id={`d-${idx}`} type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="segment" style={{ flex: "1 1 140px" }} role="radiogroup" aria-label="朝・昼・夕">
              {SLOT_OPTIONS.map(([v, l]) => (
                <button key={v} type="button" role="radio" aria-checked={slot === v} className={slot === v ? "on" : ""} onClick={() => setSlot(v)}>{l}</button>
              ))}
            </div>
          </div>
          <button
            type="button"
            className="btn primary"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const r = await decideProposalAction(p, date, slot);
                setMsg(r.error ? { ok: false, text: r.error } : { ok: true, text: r.message ?? "" });
              })
            }
          >
            {pending ? "登録中…" : "これに決める（献立に登録）"}
          </button>
          {msg && <p role={msg.ok ? "status" : "alert"} className="small" style={{ margin: 0, color: msg.ok ? "var(--accent)" : "var(--danger)" }}>{msg.text}</p>}
        </>
      )}
    </article>
  );
}

/** 相談の内容はこの端末に当日分だけ残す（レシピサイトから戻っても消えないように） */
type Saved = { date: string; msgs: Msg[]; openKey: string };
const storageKey = (memberId: number) => `ochii-menu-chat-${memberId}`;
function loadSaved(memberId: number, today: string): Saved | null {
  try {
    const raw = window.localStorage.getItem(storageKey(memberId));
    if (!raw) return null;
    const v = JSON.parse(raw) as Saved;
    return v.date === today && Array.isArray(v.msgs) ? v : null;
  } catch {
    return null;
  }
}

export default function MenuChat({ memberId, today, initialRemaining, wantedNames, openNames, configured }: { memberId: number; today: string; initialRemaining: number; wantedNames: Record<string, string>; openNames: string[]; configured: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [restored, setRestored] = useState(false);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [remaining, setRemaining] = useState(initialRemaining);
  const [openKey, setOpenKey] = useState<string>("0-0");
  const [pending, start] = useTransition();

  useEffect(() => {
    const saved = loadSaved(memberId, today);
    if (saved) {
      setMsgs(saved.msgs);
      setOpenKey(saved.openKey);
    }
    setRestored(true);
  }, [memberId, today]);

  useEffect(() => {
    if (!restored) return;
    try {
      if (msgs.length) window.localStorage.setItem(storageKey(memberId), JSON.stringify({ date: today, msgs, openKey } satisfies Saved));
      else window.localStorage.removeItem(storageKey(memberId));
    } catch {
      /* 保存できなくても相談はできる */
    }
  }, [msgs, openKey, restored, memberId, today]);

  function send(q: string) {
    const question = q.trim();
    if (!question || pending) return;
    setError(null);
    const history = msgs.map((m) => ({
      role: m.role,
      text: m.role === "user" ? m.text : `${m.text}\n提案：${(m.proposals ?? []).map((p) => p.title).join("、")}`,
    }));
    setMsgs((m) => [...m, { role: "user", text: question }]);
    setText("");
    start(async () => {
      const r = await askAction(history, question);
      if (typeof r.remaining === "number") setRemaining(r.remaining);
      if (r.error || !r.proposals) {
        setError(r.error ?? "うまくいきませんでした");
        return;
      }
      setMsgs((m) => {
        const next = [...m, { role: "model" as const, text: r.message || "こんな献立はどうでしょう。", proposals: r.proposals }];
        setOpenKey(`${next.length - 1}-0`);
        return next;
      });
    });
  }

  const examples = ["今夜なに作ろう？30分以内で", "冷蔵庫に豚こまとキャベツがある", "明日のお弁当のおかず", "週末の朝ごはん"];

  return (
    <div className="stack" style={{ gap: 10 }}>
      {!configured && <p className="small error">AIの設定がまだです（管理者向け：GEMINI_API_KEY を設定してください）。</p>}
      {msgs.length === 0 && (
        <section className="card" style={{ gap: 8 }}>
          <span className="small">何でも相談してください。食べたいものリストと最近の献立をふまえて、3つ提案します。</span>
          <div className="chips">
            {examples.map((e) => <button key={e} type="button" className="chip" onClick={() => send(e)} disabled={!configured || pending}>{e}</button>)}
          </div>
        </section>
      )}
      {msgs.map((m, i) =>
        m.role === "user" ? (
          <div key={i} style={{ alignSelf: "flex-end", maxWidth: "82%", background: "var(--accent)", color: "#fff", borderRadius: "16px 16px 4px 16px", padding: "10px 14px", fontSize: 14 }}>{m.text}</div>
        ) : (
          <div key={i} className="stack" style={{ gap: 8 }}>
            <div style={{ alignSelf: "flex-start", maxWidth: "88%", background: "#fff", border: "1px solid var(--line)", borderRadius: "16px 16px 16px 4px", padding: "10px 14px", fontSize: 14 }}>{m.text}</div>
            {(m.proposals ?? []).map((p, j) => (
              <ProposalCard key={j} p={p} idx={j} open={openKey === `${i}-${j}`} onOpen={() => setOpenKey(`${i}-${j}`)} today={today} wantedNames={wantedNames} openNames={openNames} />
            ))}
          </div>
        ),
      )}
      {pending && <p className="small muted" style={{ padding: "0 4px" }}>AIが考え中…</p>}
      {error && <p role="alert" className="error">{error}</p>}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          send(text);
        }}
        className="stack"
        style={{ gap: 4, position: "sticky", bottom: 76, background: "var(--bg)", paddingTop: 6 }}
      >
        <div className="row">
          <label htmlFor="ask" className="sr-only">AIに相談</label>
          <input id="ask" className="input grow" value={text} onChange={(e) => setText(e.target.value)} placeholder="例：明日のお弁当のおかず" maxLength={500} disabled={!configured} />
          <button className="btn primary" disabled={!configured || pending || !text.trim()}>送る</button>
        </div>
        <div className="row between">
          {msgs.length > 0 ? (
            <button type="button" className="tiny" style={{ border: 0, background: "none", color: "var(--muted)", textDecoration: "underline", padding: 0, cursor: "pointer" }} onClick={() => { setMsgs([]); setError(null); setOpenKey("0-0"); }} disabled={pending}>
              新しく相談する
            </button>
          ) : <span />}
          <span className="tiny muted">今日のAI相談：家族であと{remaining}回</span>
        </div>
      </form>
    </div>
  );
}
