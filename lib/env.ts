import "server-only";

function required(name: string): string {
  const v = process.env[name];
  if (!v) throw new Error(`環境変数 ${name} が設定されていません`);
  return v;
}

export const env = {
  supabaseUrl: () => required("SUPABASE_URL"),
  supabaseServiceKey: () => required("SUPABASE_SERVICE_ROLE_KEY"),
  sessionSecret: () => required("SESSION_SECRET"),
  initialPassphrase: () => process.env.INITIAL_PASSPHRASE ?? "",
  cronSecret: () => required("CRON_SECRET"),
  appUrl: () => (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, ""),
  lineChannelSecret: () => process.env.LINE_CHANNEL_SECRET ?? "",
  lineChannelToken: () => process.env.LINE_CHANNEL_ACCESS_TOKEN ?? "",
  googleClientId: () => process.env.GOOGLE_CLIENT_ID ?? "",
  googleClientSecret: () => process.env.GOOGLE_CLIENT_SECRET ?? "",
  tokenEncryptionKey: () => required("TOKEN_ENCRYPTION_KEY"),
  vapidPublicKey: () => process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY ?? "",
  vapidPrivateKey: () => process.env.VAPID_PRIVATE_KEY ?? "",
  geminiApiKey: () => process.env.GEMINI_API_KEY ?? "",
  /** TMDB の「APIリードアクセストークン」（v4）。作品探しに使う。なければ手入力のみ */
  tmdbToken: () => process.env.TMDB_TOKEN ?? "",
  geminiModel: () => process.env.GEMINI_MODEL || "gemini-3.6-flash",
  geminiFallbackModel: () => process.env.GEMINI_FALLBACK_MODEL || "gemini-3.5-flash-lite",
  vapidSubject: () => process.env.VAPID_SUBJECT ?? "mailto:admin@example.com",
};
