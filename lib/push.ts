import "server-only";
import webpush from "web-push";
import { db, must } from "./db";
import { env } from "./env";

let ready = false;
function setup() {
  if (ready) return true;
  if (!env.vapidPublicKey() || !env.vapidPrivateKey()) return false;
  webpush.setVapidDetails(env.vapidSubject(), env.vapidPublicKey(), env.vapidPrivateKey());
  ready = true;
  return true;
}

/** メンバーの全端末にプッシュ通知。無効になった端末は削除する */
export async function pushToMember(memberId: number, payload: { title: string; body: string; url: string }) {
  if (!setup()) return 0;
  const subs = must<{ id: number; endpoint: string; p256dh: string; auth: string }[]>(
    await db().from("push_subscriptions").select("id, endpoint, p256dh, auth").eq("member_id", memberId),
  );
  let sent = 0;
  for (const s of subs) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(payload), { TTL: 3600 * 6 });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      if (code === 404 || code === 410) await db().from("push_subscriptions").delete().eq("id", s.id);
      else console.error("push error", code, (e as Error).message);
    }
  }
  return sent;
}
