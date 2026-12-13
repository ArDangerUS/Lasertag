import "server-only";
import { prisma } from "./prisma";
import { DEFAULT_HOLIDAYS, setHolidays, type HolidayRow } from "./holidays";

// Перелік свят із бази. Кешуємо ненадовго: він міняється раз на рік, а
// читається на кожному розрахунку ціни. Після правки в налаштуваннях
// найсвіжіший перелік підхопиться протягом хвилини (або одразу — кеш
// скидає сам роут, що редагує).

let cache: { rows: HolidayRow[]; at: number } | null = null;
const TTL_MS = 60_000;

export function invalidateHolidays(): void {
  cache = null;
}

export async function loadHolidays(): Promise<HolidayRow[]> {
  const now = Date.now();
  if (cache && now - cache.at < TTL_MS) {
    setHolidays(cache.rows);
    return cache.rows;
  }
  let rows: HolidayRow[];
  try {
    const db = await prisma.holiday.findMany({ orderBy: { date: "asc" } });
    // Порожня таблиця = базу ще не заповнили: працюємо за чинним законом,
    // а не без свят узагалі.
    rows = db.length
      ? db.map((h) => ({ date: h.date, name: h.name, active: h.active }))
      : DEFAULT_HOLIDAYS;
  } catch {
    rows = DEFAULT_HOLIDAYS; // таблиці ще немає — не валимо розрахунок цін
  }
  cache = { rows, at: now };
  setHolidays(rows);
  return rows;
}
