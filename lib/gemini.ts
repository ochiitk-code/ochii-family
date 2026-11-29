import "server-only";
import { env } from "./env";

export type ChatTurn = { role: "user" | "model"; text: string };

export class AiError extends Error {}

export function geminiConfigured() {
  return !!env.geminiApiKey();
}

/** モデルごとの「考える深さ」：献立に深い推論は不要なので一番軽くする */
function thinkingFor(model: string) {
  if (model.includes("lite")) return undefined;
  if (model.startsWith("gemini-3.8")) return { thinkingLevel: "low" };
  return { thinkingLevel: "minimal" };
}

class RetryableError extends Error {}

async function callModel(model: string, opts: { system: string; turns: ChatTurn[]; schema: object; temperature?: number }, timeoutMs: number) {
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;
  const started = Date.now();
  let res: Response;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-goog-api-key": env.geminiApiKey() },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: opts.system }] },
        contents: opts.turns.map((t) => ({ role: t.role, parts: [{ text: t.text }] })),
        generationConfig: {
          responseMimeType: "application/json",
          responseSchema: opts.schema,
          temperature: opts.temperature ?? 0.8,
          ...(thinkingFor(model) ? { thinkingConfig: thinkingFor(model) } : {}),
        },
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(timeoutMs),
    });
  } catch (e) {
    console.error(`gemini ${model} timeout/network after ${Date.now() - started}ms:`, (e as Error).message);
    throw new RetryableError("AIの返事が時間内に来ませんでした。もう一度どうぞ。");
  }
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).slice(0, 500);
    console.error(`gemini ${model} error ${res.status}:`, body);
    if (res.status === 429 || res.status >= 500 || res.status === 404 || res.status === 400) {
      throw new RetryableError(res.status === 429 ? "AIの利用が混み合っているか、今日の無料枠を使い切りました。少し時間をおいてください。" : `AIの呼び出しに失敗しました（${res.status}）`);
    }
    throw new AiError(`AIの呼び出しに失敗しました（${res.status}）`);
  }
  console.log(`gemini ${model} ok in ${Date.now() - started}ms`);
  const j = await res.json();
  const text: string | undefined = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new RetryableError("AIから答えが返ってきませんでした。言い方を変えてもう一度どうぞ。");
  return text;
}

/** Gemini に JSON で答えてもらう（responseSchema で形を指定）。遅い・失敗したときは軽いモデルでもう一度 */
export async function generateJson<T = unknown>(opts: { system: string; turns: ChatTurn[]; schema: object; temperature?: number }): Promise<T> {
  if (!geminiConfigured()) throw new AiError("AIの設定がまだです（管理者向け：GEMINI_API_KEY を設定してください）");
  const primary = env.geminiModel();
  const fallback = env.geminiFallbackModel();
  let text: string;
  try {
    text = await callModel(primary, opts, 25000);
  } catch (e) {
    if (!(e instanceof RetryableError) || !fallback || fallback === primary) throw new AiError((e as Error).message);
    try {
      text = await callModel(fallback, opts, 25000);
    } catch (e2) {
      throw new AiError((e2 as Error).message);
    }
  }
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AiError("AIの答えを読み取れませんでした。もう一度どうぞ。");
  }
}
