// 天気（Open-Meteo：無料・APIキー不要）。小金井市の今日の予報
const LAT = 35.6995;
const LON = 139.503;

const WMO: Record<number, string> = {
  0: "快晴", 1: "晴れ", 2: "晴れ時々くもり", 3: "くもり", 45: "霧", 48: "霧",
  51: "霧雨", 53: "霧雨", 55: "霧雨", 61: "小雨", 63: "雨", 65: "大雨",
  66: "冷たい雨", 67: "冷たい雨", 71: "小雪", 73: "雪", 75: "大雪", 77: "雪",
  80: "にわか雨", 81: "にわか雨", 82: "激しいにわか雨", 85: "にわか雪", 86: "にわか雪",
  95: "雷雨", 96: "雷雨", 99: "雷雨",
};

/** 6時間ごとの天気マーク（0-6・6-12・12-18・18-24時） */
export type WeatherBlock = { from: number; to: number; code: number; icon: string; label: string; rainChance: number | null };
export type Weather = { label: string; max: number; min: number; rainChance: number | null; blocks: WeatherBlock[] };

export function weatherIcon(code: number): string {
  if (code === 0 || code === 1) return "☀️";
  if (code === 2) return "⛅";
  if (code === 3) return "☁️";
  if (code === 45 || code === 48) return "🌫️";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "❄️";
  if (code >= 95) return "⛈️";
  if (code >= 51) return "☔";
  return "☁️";
}

/** 1時間ごとの天気コードを6時間ずつにまとめる。いちばん悪い天気（コードが大きい方）を代表にする */
export function toBlocks(codes: number[], rain: (number | null)[]): WeatherBlock[] {
  const out: WeatherBlock[] = [];
  for (let from = 0; from < 24; from += 6) {
    const cs = codes.slice(from, from + 6).filter((c) => typeof c === "number");
    if (!cs.length) continue;
    const code = Math.max(...cs);
    const rs = rain.slice(from, from + 6).filter((r): r is number => typeof r === "number");
    out.push({ from, to: from + 6, code, icon: weatherIcon(code), label: WMO[code] ?? "—", rainChance: rs.length ? Math.max(...rs) : null });
  }
  return out;
}

export async function getTodayWeather(): Promise<Weather | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&hourly=weather_code,precipitation_probability&timezone=Asia%2FTokyo&forecast_days=1`;
    const res = await fetch(url, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    const j = await res.json();
    const d = j.daily;
    return {
      label: WMO[d.weather_code[0]] ?? "—",
      max: Math.round(d.temperature_2m_max[0]),
      min: Math.round(d.temperature_2m_min[0]),
      rainChance: d.precipitation_probability_max?.[0] ?? null,
      blocks: toBlocks(j.hourly?.weather_code ?? [], j.hourly?.precipitation_probability ?? []),
    };
  } catch {
    return null;
  }
}
