import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, can } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { invalidateHolidays } from "@/lib/holidays-server";
import { DEFAULT_HOLIDAYS } from "@/lib/holidays";
import { z } from "zod";

export const dynamic = "force-dynamic";

// "MM-DD" | "YYYY-MM-DD" | "EASTER" | "TRINITY"
const DATE_RE = /^(\d{2}-\d{2}|\d{4}-\d{2}-\d{2}|EASTER|TRINITY)$/;

const schema = z.object({
  date: z.string().regex(DATE_RE),
  name: z.string().min(1).max(120),
});

function validCalendarDate(date: string): boolean {
  if (date === "EASTER" || date === "TRINITY") return true;
  // Перевіряємо, що такий день справді існує: 02-30 або 13-01 не приймаємо.
  const [m, d] = date.length === 5 ? date.split("-") : date.slice(5).split("-");
  const month = Number(m);
  const day = Number(d);
  if (month < 1 || month > 12 || day < 1) return false;
  // 29 лютого дозволяємо: у високосний рік воно є
  const maxDay = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1];
  return day <= maxDay;
}

// Перелік свят. Порожня таблиця означає «ще не заповнювали» — тоді діє
// чинний перелік за законом, тож перший GET одразу його і створює.
export async function GET() {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "editCatalog")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const count = await prisma.holiday.count();
  if (count === 0) {
    await prisma.holiday.createMany({ data: DEFAULT_HOLIDAYS });
    invalidateHolidays();
  }
  const rows = await prisma.holiday.findMany({ orderBy: { date: "asc" } });
  return NextResponse.json({ holidays: rows });
}

export async function POST(req: NextRequest) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "editCatalog")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Вкажіть дату (ДД.ММ або повну) і назву свята" },
      { status: 400 }
    );
  }
  const { date, name } = parsed.data;
  if (!validCalendarDate(date)) {
    return NextResponse.json({ error: "Такої дати не існує" }, { status: 400 });
  }
  const dup = await prisma.holiday.findUnique({ where: { date } });
  if (dup) {
    return NextResponse.json({ error: "Така дата вже є в переліку" }, { status: 409 });
  }

  const row = await prisma.holiday.create({ data: { date, name } });
  invalidateHolidays();
  await audit({
    actor: user,
    action: "CREATE",
    entity: "Holiday",
    entityId: row.id,
    summary: `Додано свято «${name}» (${date})`,
  });
  return NextResponse.json({ ok: true, id: row.id });
}
