// Small data shared by the library apps and the desktop widgets. Kept apart from
// the app modules so the widgets don't pull whole apps into the first load.

export type Place = { id: number; name: string; admin1?: string; country?: string; latitude: number; longitude: number };

// The city the Weather and Maps apps and the weather widget start on.
export const homePlace: Place = { id: 3448439, name: "São Paulo", admin1: "São Paulo", country: "Brazil", latitude: -23.5475, longitude: -46.63611 };

export function conditions(code: number) {
  if (code === 0) return "Clear";
  if (code <= 3) return "Cloudy";
  if (code <= 48) return "Fog";
  if (code <= 57) return "Drizzle";
  if (code <= 67) return "Rain";
  if (code <= 77) return "Snow";
  if (code <= 86) return "Showers";
  return "Thunderstorms";
}

export const tickers = {
  AAPL: { name: "Apple", values: [72, 68, 75, 73, 84, 81, 95, 91, 105, 104, 116, 113] },
  MSFT: { name: "Microsoft", values: [110, 115, 108, 107, 116, 113, 105, 101, 114, 118, 123, 121] },
  NVDA: { name: "NVIDIA", values: [57, 50, 54, 63, 68, 62, 69, 73, 67, 80, 89, 96] },
  GOOGL: { name: "Alphabet", values: [107, 113, 120, 125, 119, 111, 108, 101, 106, 103, 100, 105] },
} as const;
export type Ticker = keyof typeof tickers;
export const defaultWatchlist: Ticker[] = ["AAPL", "MSFT", "NVDA"];

export type CalendarEvent = { id: string; date: string; title: string; time: string };
export const noEvents: CalendarEvent[] = [];
export const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
