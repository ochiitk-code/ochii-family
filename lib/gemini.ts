import "server-only";
import { env } from "./env";

export type ChatTurn = { role: "user" | "model"; text: string };

export class AiError extends Error {}

export function geminiConfigured() {
  return !!env.geminiApiKey();
}

/** Gemini に JSON で答えてもらう（responseSchema で形を指定） */
export async function generateJson<T = unknown>(opts: { system: string; turns: ChatTurn[]; schema: object; temperature?: number }): Promise<T> {
  if (!geminiConfigured()) throw new AiError("AIの設定がまだです（管理者向け：GEMINI_API_KEY を設定してください）");
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(env.geminiModel())}:generateContent`;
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
        // 献立の提案に深い推論は不要。速さを優先する
        thinkingConfig: { thinkingLevel: "low" },
      },
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(45000),
  });
  } catch (e) {
    console.error("gemini fetch failed", e);
    throw new AiError("AIの返事が時間内に来ませんでした。もう一度どうぞ。");
  }
  if (res.status === 429) throw new AiError("AIの利用が混み合っているか、今日の無料枠を使い切りました。少し時間をおいてください。");
  if (!res.ok) console.error("gemini error", res.status, (await res.text().catch(() => "")).slice(0, 500));
  if (!res.ok) throw new AiError(`AIの呼び出しに失敗しました（${res.status}）`);
  const j = await res.json();
  const text: string | undefined = j?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? "").join("");
  if (!text) throw new AiError("AIから答えが返ってきませんでした。言い方を変えてもう一度どうぞ。");
  try {
    return JSON.parse(text) as T;
  } catch {
    throw new AiError("AIの答えを読み取れませんでした。もう一度どうぞ。");
  }
}
