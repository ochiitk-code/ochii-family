"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { registerGachaAction, spinGachaAction } from "@/app/(main)/gohan/gacha/actions";
import type { GachaResult, GachaSource } from "@/lib/gacha-core";
import type { Slot } from "@/lib/meal-core";
import s from "./Gacha.module.css";

type Phase = "idle" | "turning" | "dropped" | "open";
type Day = { date: string; label: string; filled: Slot[] };

const COLOR: Record<GachaSource, string> = { want: "#EC4899", old: "#16A34A", std: "#2563EB" };
const TAG: Record<GachaSource, [string, string]> = { want: ["#FCE7F3", "#9D174D"], old: ["#DCFCE7", "#166534"], std: ["#DBEAFE", "#1E40AF"] };
const SLOT_OPTIONS: [Slot, string][] = [["breakfast", "朝"], ["lunch", "昼"], ["dinner", "夕"]];
const capBg = (c: string) => `linear-gradient(180deg, ${c} 0 50%, #FFFFFF 50% 100%)`;

const DOME: [number, number, number, string][] = [
  [30, 150, 0, "#EC4899"], [78, 168, 30, "#16A34A"], [126, 176, -20, "#2563EB"], [172, 166, 15, "#F59E0B"], [200, 130, -35, "#EC4899"],
  [16, 104, 40, "#2563EB"], [62, 118, -10, "#16A34A"], [110, 128, 25, "#F59E0B"], [156, 112, -30, "#2563EB"], [96, 80, 10, "#EC4899"],
  [140, 66, -15, "#16A34A"], [48, 62, 35, "#2563EB"], [180, 82, 20, "#F59E0B"], [118, 30, -25, "#EC4899"],
];

function firstFree(days: Day[]): { date: string; slot: Slot } {
  for (const d of days) {
    if (!d.filled.includes("dinner")) return { date: d.date, slot: "dinner" };
    const free = SLOT_OPTIONS.find(([v]) => !d.filled.includes(v));
    if (free) return { date: d.date, slot: free[0] };
  }
  return { date: days[0]?.date ?? "", slot: "dinner" };
}

export default function GachaMachine({ initialLeft, days: initialDays }: { initialLeft: number; days: Day[] }) {
  const [phase, setPhase] = useState<Phase>("idle");
  const [left, setLeft] = useState(initialLeft);
  const [result, setResult] = useState<GachaResult | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [days, setDays] = useState(initialDays);
  const [target, setTarget] = useState(() => firstFree(initialDays));
  const [done, setDone] = useState<{ message: string; href?: string } | null>(null);
  const [regError, setRegError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const openBtn = useRef<HTMLButtonElement>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  useEffect(() => { if (phase === "dropped") openBtn.current?.focus(); }, [phase]);

  const day = useMemo(() => days.find((d) => d.date === target.date) ?? days[0], [days, target.date]);
  const slotTaken = !!day?.filled.includes(target.slot);

  async function spin() {
    if (phase === "turning" || left <= 0) return;
    setError(null);
    setDone(null);
    setRegError(null);
    setPhase("turning");
    const started = Date.now();
    const r = await spinGachaAction();
    const wait = Math.max(0, 1150 - (Date.now() - started));
    timer.current = setTimeout(() => {
      if (typeof r.left === "number") setLeft(r.left);
      if (r.error || !r.result) {
        setError(r.error ?? "うまく回りませんでした");
        setPhase("idle");
        return;
      }
      setResult(r.result);
      setTarget(firstFree(days));
      setPhase("dropped");
    }, wait);
  }

  function register() {
    if (!result || slotTaken) return;
    setRegError(null);
    start(async () => {
      const r = await registerGachaAction(result.spinId, target.date, target.slot);
      if (r.error) {
        setRegError(r.error);
        return;
      }
      setDays((ds) => ds.map((d) => (d.date === target.date ? { ...d, filled: [...d.filled, target.slot] } : d)));
      setDone({ message: r.message ?? "登録しました", href: r.mealHref });
    });
  }

  const hint =
    error ?? (phase === "turning" ? "ガラガラ…" : phase === "dropped" ? "カプセルが出た！ タップして開けよう" : left <= 0 ? "今日のガチャはおしまい。また明日！" : "ハンドルを回してね");
  const color = result ? COLOR[result.source] : "#EC4899";

  return (
    <div className={s.wrap}>
      <div className="row between" style={{ width: "100%", padding: "0 4px" }}>
        <span className="small" style={{ fontWeight: 700 }}>何を食べるか、ガチャで決めよう</span>
        <span className="tiny muted">今日あと <strong style={{ color: "var(--accent)", fontSize: 14 }}>{left}</strong> 回（家族で）</span>
      </div>

      <div className={s.machine}>
        <div className={s.dome} aria-hidden="true">
          <div className={`${s.domeInner} ${phase === "turning" ? s.shaking : ""}`}>
            {DOME.map(([x, y, r, c], i) => (
              <div key={i} className={s.cap} style={{ left: x, top: y, transform: `rotate(${r}deg)`, background: capBg(c) }} />
            ))}
          </div>
          <div className={s.shine} />
        </div>
        <div className={s.neck} aria-hidden="true" />
        <div className={s.body}>
          <div className={s.plate} aria-hidden="true"><span>ごはんガチャ</span></div>
          <button type="button" className={s.handle} onClick={spin} disabled={phase === "turning" || phase === "dropped" || left <= 0} aria-label="ハンドルを回してガチャを引く">
            <div className={`${s.handleInner} ${phase === "turning" ? s.turning : ""}`}>
              <div className={s.bar} />
              <div className={s.knob} />
            </div>
          </button>
          <span className={s.handleLabel} aria-hidden="true">ここを回す</span>
          <div className={s.outlet}>
            {phase === "dropped" ? (
              <div className={s.dropped}>
                <button ref={openBtn} type="button" className={`${s.outletCap} ${s.ready}`} style={{ background: capBg(color) }} onClick={() => setPhase("open")} aria-label="カプセルを開ける" />
              </div>
            ) : (
              <span className={s.outletEmpty}>取り出し口</span>
            )}
          </div>
        </div>
        <div className={s.base} aria-hidden="true" />
      </div>

      <p role="status" className="small" style={{ margin: 0, fontWeight: 700, color: error ? "var(--danger)" : phase === "dropped" ? "var(--accent)" : "var(--muted)", textAlign: "center" }}>{hint}</p>

      <div className={s.legend}>
        <span><i style={{ background: COLOR.want }} />食べたいリスト</span>
        <span><i style={{ background: COLOR.old }} />久しぶりの献立</span>
        <span><i style={{ background: COLOR.std }} />定番</span>
      </div>

      {phase === "open" && result && (
        <div className={`${s.overlay} ${s.fade}`} role="dialog" aria-modal="true" aria-label="ガチャの結果">
          <div className={s.stage}>
            <div className={`${s.half} ${s.top} ${s.openTop}`} style={{ background: color }} aria-hidden="true" />
            <div className={`${s.half} ${s.bottom} ${s.openBottom}`} aria-hidden="true" />
            <div className={`${s.paper} ${s.unfold}`}>
              <div className="row between">
                <span className="tiny muted">出てきたのは…</span>
                <span className="tag" style={{ background: TAG[result.source][0], color: TAG[result.source][1], fontWeight: 700 }}>{result.tag}</span>
              </div>
              <div className={s.dish}>{result.title}</div>
              <span className="small muted">{result.note}</span>

              {done ? (
                <div className="stack" style={{ gap: 8, paddingTop: 4 }}>
                  <p role="status" className="small" style={{ margin: 0, color: "var(--accent)", fontWeight: 700, lineHeight: 1.6 }}>{done.message}</p>
                  {done.href && <Link href={done.href} className="btn primary">材料を出して買い物リストへ</Link>}
                  <button type="button" className="btn" onClick={() => setPhase("idle")}>ガチャに戻る</button>
                </div>
              ) : (
                <div className="stack" style={{ gap: 8, paddingTop: 4 }}>
                  <span className="label">いつ食べる？（決まっている枠は選べません）</span>
                  <div className="chips" role="radiogroup" aria-label="日付">
                    {days.map((d) => (
                      <button key={d.date} type="button" role="radio" aria-checked={target.date === d.date} className={target.date === d.date ? "chip on" : "chip"} onClick={() => setTarget({ date: d.date, slot: SLOT_OPTIONS.find(([v]) => !d.filled.includes(v))?.[0] ?? target.slot })}>
                        {d.label}
                      </button>
                    ))}
                  </div>
                  <div className="segment" role="radiogroup" aria-label="朝・昼・夕">
                    {SLOT_OPTIONS.map(([v, l]) => {
                      const taken = !!day?.filled.includes(v);
                      return (
                        <button key={v} type="button" role="radio" aria-checked={target.slot === v} disabled={taken} className={target.slot === v && !taken ? "on" : ""} onClick={() => setTarget((t) => ({ ...t, slot: v }))} style={taken ? { textDecoration: "line-through", opacity: 0.5 } : undefined}>
                          {l}{taken ? "（済）" : ""}
                        </button>
                      );
                    })}
                  </div>
                  <button type="button" className="btn primary" disabled={pending || slotTaken} onClick={register}>{pending ? "登録中…" : "この献立に決める"}</button>
                  {regError && <p role="alert" className="error small" style={{ margin: 0 }}>{regError}</p>}
                  <button type="button" className="btn" disabled={left <= 0 || pending} onClick={() => { setPhase("idle"); setTimeout(spin, 120); }}>
                    {left > 0 ? `もう1回まわす（あと${left}回）` : "今日はもう回せません"}
                  </button>
                  <button type="button" className="btn sm" style={{ border: 0, background: "none", color: "var(--muted)" }} onClick={() => setPhase("idle")} disabled={pending}>今日はやめておく</button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
