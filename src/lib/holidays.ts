// Перелік святкових днів, у які діє вихідний (вищий) тариф.
//
// Перелік зберігається в базі й редагується адміністратором у CRM, бо закон
// його час від часу змінює (у 2023-му Різдво переїхало з 7 січня на 25-те).
// Тут — лише робота з уже завантаженим переліком; сам він підставляється
// через setHolidays(): на сервері з бази, у браузері — з каталогу, що
// прийшов разом зі сторінкою.
//
// Поки нічого не підставлено, діє DEFAULT_HOLIDAYS — чинний перелік за
// ст. 73 КЗпП. Тобто навіть якщо база недоступна, ціни рахуються правильно.

export type HolidayRow = {
  // "MM-DD" | "YYYY-MM-DD" | "EASTER" | "TRINITY"
  date: string;
  name: string;
  active: boolean;
};

export const DEFAULT_HOLIDAYS: HolidayRow[] = [
  { date: "01-01", name: "Новий рік", active: true },
  { date: "03-08", name: "Міжнародний день прав жінок", active: true },
  { date: "05-01", name: "День праці", active: true },
  { date: "05-09", name: "День памʼяті та перемоги над нацизмом", active: true },
  { date: "06-28", name: "День Конституції", active: true },
  { date: "08-24", name: "День Незалежності", active: true },
  { date: "10-01", name: "День захисників і захисниць", active: true },
  { date: "12-25", name: "Різдво Христове", active: true },
  { date: "EASTER", name: "Великдень", active: true },
  { date: "TRINITY", name: "Трійця", active: true },
];

let CURRENT: HolidayRow[] = DEFAULT_HOLIDAYS;

/** Підставити перелік (сервер — з бази, браузер — з каталогу сторінки). */
export function setHolidays(rows: HolidayRow[] | null | undefined): void {
  CURRENT = rows && rows.length ? rows : DEFAULT_HOLIDAYS;
}

export function getHolidays(): HolidayRow[] {
  return CURRENT;
}

/**
 * Великдень за юліанською пасхалією, переведений у григоріанську дату
 * (ПЦУ рахує Великдень саме так). Алгоритм Мееуса + 13 днів. 1900–2099.
 */
export function orthodoxEasterISO(year: number): string {
  const a = year % 4;
  const b = year % 7;
  const c = year % 19;
  const d = (19 * c + 15) % 30;
  const e = (2 * a + 4 * b - d + 34) % 7;
  const month = Math.floor((d + e + 114) / 31); // юліанський місяць
  const day = ((d + e + 114) % 31) + 1; // юліанський день
  const dt = new Date(year, month - 1, day + 13, 12); // +13 днів → григоріанська
  return toISO(dt);
}

/** Трійця (Пʼятидесятниця) — 49-й день після Великодня. */
export function trinityISO(year: number): string {
  const d = new Date(orthodoxEasterISO(year) + "T12:00:00");
  d.setDate(d.getDate() + 49);
  return toISO(d);
}

function toISO(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

/** Конкретна дата, на яку припадає рядок переліку в заданому році. */
export function holidayDateIn(row: HolidayRow, year: number): string {
  if (row.date === "EASTER") return orthodoxEasterISO(year);
  if (row.date === "TRINITY") return trinityISO(year);
  if (row.date.length === 5) return `${year}-${row.date}`;
  return row.date; // разова дата
}

export function isHolidayDate(iso: string): boolean {
  const year = Number(iso.slice(0, 4));
  const mmdd = iso.slice(5);
  for (const h of CURRENT) {
    if (!h.active) continue;
    if (h.date === iso) return true; // разова дата
    if (h.date.length === 5 && h.date === mmdd) return true; // щорічна
    if (h.date === "EASTER" && iso === orthodoxEasterISO(year)) return true;
    if (h.date === "TRINITY" && iso === trinityISO(year)) return true;
  }
  return false;
}

/** Назва свята для показу («1 січня — Новий рік»), або "" якщо це не свято. */
export function holidayName(iso: string): string {
  const year = Number(iso.slice(0, 4));
  const mmdd = iso.slice(5);
  for (const h of CURRENT) {
    if (!h.active) continue;
    if (
      h.date === iso ||
      (h.date.length === 5 && h.date === mmdd) ||
      (h.date === "EASTER" && iso === orthodoxEasterISO(year)) ||
      (h.date === "TRINITY" && iso === trinityISO(year))
    ) {
      return h.name;
    }
  }
  return "";
}
