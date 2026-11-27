"use client";

import { useEffect, useState } from "react";

function urlBase64ToUint8Array(base64: string) {
  const padding = "=".repeat((4 - (base64.length % 4)) % 4);
  const raw = atob((base64 + padding).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from([...raw].map((c) => c.charCodeAt(0)));
}

/** この端末で夜の通知を受け取る設定 */
export default function PushSetup({ vapidKey }: { vapidKey: string }) {
  const [status, setStatus] = useState<"loading" | "unsupported" | "ios-home" | "off" | "on" | "denied">("loading");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as unknown as { standalone?: boolean }).standalone;
      const ios = /iPhone|iPad|iPod/.test(navigator.userAgent);
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) return setStatus(ios && !standalone ? "ios-home" : "unsupported");
      if (Notification.permission === "denied") return setStatus("denied");
      const reg = await navigator.serviceWorker.register("/sw.js");
      const sub = await reg.pushManager.getSubscription();
      setStatus(sub ? "on" : "off");
    })().catch(() => setStatus("unsupported"));
  }, []);

  async function enable() {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== "granted") return setStatus("denied");
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToUint8Array(vapidKey) });
      const res = await fetch("/api/push/subscribe", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(sub) });
      setStatus(res.ok ? "on" : "off");
    } finally {
      setBusy(false);
    }
  }

  async function disable() {
    setBusy(true);
    try {
      const reg = await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.getSubscription();
      if (sub) {
        await fetch("/api/push/subscribe", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ endpoint: sub.endpoint }) });
        await sub.unsubscribe();
      }
      setStatus("off");
    } finally {
      setBusy(false);
    }
  }

  if (!vapidKey) return <p className="small muted">プッシュ通知の鍵が未設定です（管理者向け：VAPIDキーを設定してください）</p>;
  if (status === "loading") return <p className="small muted">確認中…</p>;
  if (status === "ios-home") return <p className="small muted">iPhoneでは、Safariの共有ボタンから「ホーム画面に追加」し、ホーム画面のアイコンから開くと通知を受け取れます。</p>;
  if (status === "unsupported") return <p className="small muted">この端末・ブラウザはプッシュ通知に対応していません。</p>;
  if (status === "denied") return <p className="small muted">通知がブロックされています。端末の設定でこのアプリの通知を許可してください。</p>;
  return status === "on" ? (
    <div className="row between"><span className="small">この端末で受け取る：オン</span><button className="btn sm" onClick={disable} disabled={busy}>オフにする</button></div>
  ) : (
    <button className="btn primary" onClick={enable} disabled={busy}>この端末で夜の通知を受け取る</button>
  );
}
