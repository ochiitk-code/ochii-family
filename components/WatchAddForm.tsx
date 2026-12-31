"use client";

import { useState, useTransition } from "react";
import { addWatch, providersAction, searchWatchAction } from "@/app/(main)/watch/actions";
import { KIND_LABEL, posterUrl, WATCH_KINDS, WHERE_PRESETS, type TmdbHit, type WatchKind } from "@/lib/watch-core";
import SubmitButton from "./SubmitButton";

const CUSTOM = "__custom";

export default function WatchAddForm({ searchEnabled }: { searchEnabled: boolean }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<TmdbHit[] | null>(null);
  const [searchErr, setSearchErr] = useState<string | null>(null);
  const [picked, setPicked] = useState<TmdbHit | null>(null);
  const [title, setTitle] = useState("");
  const [kind, setKind] = useState<WatchKind>("movie");
  const [where, setWhere] = useState<string>("");
  const [custom, setCustom] = useState("");
  const [providers, setProviders] = useState<string[]>([]);
  const [searching, startSearch] = useTransition();
  const [loadingProv, startProv] = useTransition();

  function search() {
    if (!q.trim()) return;
    setSearchErr(null);
    startSearch(async () => {
      const r = await searchWatchAction(q);
      if (r.error) setSearchErr(r.error);
      setHits(r.hits ?? []);
    });
  }

  function pick(h: TmdbHit) {
    setPicked(h);
    setTitle(h.title);
    setKind(h.kind);
    setHits(null);
    setProviders([]);
    startProv(async () => {
      const p = await providersAction(h.tmdbType, h.tmdbId);
      setProviders(p);
      if (p.length) setWhere(p.join("・").slice(0, 60));
    });
  }

  function clearPick() {
    setPicked(null);
    setProviders([]);
  }

  const whereValue = where === CUSTOM ? custom : where;
  const chips = [...new Set([...(providers.length ? [providers.join("・").slice(0, 60)] : []), ...WHERE_PRESETS])];

  return (
    <div className="stack" style={{ gap: 14 }}>
      {searchEnabled && (
        <section className="card" style={{ gap: 8 }}>
          <label htmlFor="w-q" className="label">作品を探す（ポスターと配信サービスを自動で入れます）</label>
          <div className="row">
            <input id="w-q" className="input grow" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); search(); } }} placeholder="例：千と千尋" maxLength={60} enterKeyHint="search" />
            <button type="button" className="btn" onClick={search} disabled={searching || !q.trim()}>{searching ? "…" : "探す"}</button>
          </div>
          {searchErr && <p role="alert" className="error small" style={{ margin: 0 }}>{searchErr}</p>}
          {hits && hits.length === 0 && !searchErr && <p className="small muted" style={{ margin: 0 }}>見つかりませんでした。下に作品名を直接入れてください。</p>}
          {hits && hits.length > 0 && (
            <ul className="stack" style={{ gap: 6, listStyle: "none", margin: 0, padding: 0 }}>
              {hits.map((h) => {
                const url = posterUrl(h.posterPath, "w92");
                return (
                  <li key={`${h.tmdbType}-${h.tmdbId}`}>
                    <button type="button" onClick={() => pick(h)} className="row" style={{ width: "100%", gap: 10, textAlign: "left", background: "#fff", border: "1px solid var(--line)", borderRadius: 10, padding: 6, cursor: "pointer", minHeight: 56 }}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      {url ? <img src={url} alt="" width={32} height={46} style={{ width: 32, height: 46, objectFit: "cover", borderRadius: 4, flexShrink: 0 }} /> : <span style={{ width: 32, height: 46, borderRadius: 4, background: "#E8E2D8", flexShrink: 0 }} />}
                      <span className="stack" style={{ gap: 2, minWidth: 0 }}>
                        <span style={{ fontWeight: 700, fontSize: 14 }}>{h.title}{h.year ? `（${h.year}）` : ""}</span>
                        <span className="tiny muted">{KIND_LABEL[h.kind]}{h.overview ? `・${h.overview}` : ""}</span>
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      )}

      <form action={addWatch} className="card" style={{ gap: 14 }}>
        {picked && (
          <div className="row" style={{ gap: 10, alignItems: "center" }}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {posterUrl(picked.posterPath, "w92") && <img src={posterUrl(picked.posterPath, "w92")!} alt="" width={40} height={58} style={{ width: 40, height: 58, objectFit: "cover", borderRadius: 6 }} />}
            <span className="small grow">TMDBの作品「{picked.title}{picked.year ? `（${picked.year}）` : ""}」で登録します</span>
            <button type="button" className="link-btn small" onClick={clearPick}>やめる</button>
            <input type="hidden" name="tmdbType" value={picked.tmdbType} />
            <input type="hidden" name="tmdbId" value={picked.tmdbId} />
            <input type="hidden" name="posterPath" value={picked.posterPath ?? ""} />
            <input type="hidden" name="year" value={picked.year ?? ""} />
          </div>
        )}
        <div className="field">
          <label className="label" htmlFor="w-title">作品名</label>
          <input id="w-title" name="title" className="input" required maxLength={80} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="例：千と千尋の神隠し" />
        </div>

        <fieldset className="stack" style={{ gap: 8, border: 0, padding: 0, margin: 0 }}>
          <legend className="label" style={{ marginBottom: 8 }}>種類</legend>
          <input type="hidden" name="kind" value={kind} />
          <div className="chips">
            {WATCH_KINDS.map((k) => (
              <button key={k} type="button" aria-pressed={kind === k} className={kind === k ? "chip on" : "chip"} onClick={() => setKind(k)}>{KIND_LABEL[k]}</button>
            ))}
          </div>
        </fieldset>

        <fieldset className="stack" style={{ gap: 8, border: 0, padding: 0, margin: 0 }}>
          <legend className="label" style={{ marginBottom: 8 }}>どこで見る？（わからなければ空でOK）</legend>
          {loadingProv && <span className="tiny muted">配信サービスを調べています…</span>}
          <input type="hidden" name="where" value={whereValue} />
          <div className="chips">
            {chips.map((p) => (
              <button key={p} type="button" aria-pressed={where === p} className={where === p ? "chip on" : "chip"} onClick={() => setWhere(where === p ? "" : p)}>{p}</button>
            ))}
            <button type="button" aria-pressed={where === CUSTOM} className={where === CUSTOM ? "chip on" : "chip"} onClick={() => setWhere(where === CUSTOM ? "" : CUSTOM)}>＋入力</button>
          </div>
          {where === CUSTOM && (
            <>
              <label className="sr-only" htmlFor="w-where">見る場所</label>
              <input id="w-where" className="input" value={custom} onChange={(e) => setCustom(e.target.value)} maxLength={60} placeholder="例：Hulu、DVD、BS" autoFocus />
            </>
          )}
        </fieldset>

        <div className="field">
          <label className="label" htmlFor="w-memo">ひとこと（任意）</label>
          <input id="w-memo" name="memo" className="input" maxLength={200} placeholder="例：年末にみんなで" />
        </div>
        <SubmitButton className="btn primary" pendingText="追加中…">追加する</SubmitButton>
        <p className="tiny muted" style={{ margin: 0 }}>同じ作品がもうリストにあるときは、追加せずに「みたい！」を付けます。</p>
      </form>
      {searchEnabled && <p className="tiny muted" style={{ margin: 0, padding: "0 4px" }}>作品の情報：TMDB（This product uses the TMDB API but is not endorsed or certified by TMDB.）・配信情報：JustWatch</p>}
    </div>
  );
}
