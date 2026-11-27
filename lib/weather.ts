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

export type Weather = { label: string; max: number; min: number; rainChance: number | null };

export async function getTodayWeather(): Promise<Weather | null> {
  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${LAT}&longitude=${LON}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo&forecast_days=1`;
    const res = await fetch(url, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    const j = await res.json();
    const d = j.daily;
    return {
      label: WMO[d.weather_code[0]] ?? "—",
      max: Math.round(d.temperature_2m_max[0]),
      min: Math.round(d.temperature_2m_min[0]),
      rainChance: d.precipitation_probability_max?.[0] ?? null,
    };
  } catch {
    return null;
  }
}
