import "server-only";
import { env } from "./env";

/** 定時実行からの呼び出しか（Authorization: Bearer CRON_SECRET） */
export function isCronRequest(req: Request) {
  return req.headers.get("authorization") === `Bearer ${env.cronSecret()}`;
}
