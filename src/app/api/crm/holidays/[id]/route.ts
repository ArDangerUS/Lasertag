import { NextRequest, NextResponse } from "next/server";
import { getCurrentUser, can } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { audit } from "@/lib/audit";
import { invalidateHolidays } from "@/lib/holidays-server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const schema = z.object({
  name: z.string().min(1).max(120).optional(),
  active: z.boolean().optional(),
});

export async function PATCH(req: NextRequest, { params }: { params: { id: string } }) {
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
  if (!parsed.success) return NextResponse.json({ error: "Перевірте поля" }, { status: 400 });

  const before = await prisma.holiday.findUnique({ where: { id: params.id } });
  if (!before) return NextResponse.json({ error: "Не знайдено" }, { status: 404 });

  const row = await prisma.holiday.update({
    where: { id: params.id },
    data: { name: parsed.data.name ?? undefined, active: parsed.data.active ?? undefined },
  });
  invalidateHolidays();

  const changes: string[] = [];
  if (parsed.data.name && parsed.data.name !== before.name) {
    changes.push(`назва: «${before.name}» → «${parsed.data.name}»`);
  }
  if (parsed.data.active != null && parsed.data.active !== before.active) {
    changes.push(parsed.data.active ? "увімкнено" : "вимкнено");
  }
  if (changes.length) {
    await audit({
      actor: user,
      action: "UPDATE",
      entity: "Holiday",
      entityId: row.id,
      summary: `Свято «${before.name}» (${before.date}): ${changes.join(", ")}`,
    });
  }
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: { id: string } }) {
  const user = await getCurrentUser();
  if (!user || !can(user.role, "editCatalog")) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const row = await prisma.holiday.findUnique({ where: { id: params.id } });
  if (!row) return NextResponse.json({ error: "Не знайдено" }, { status: 404 });

  await prisma.holiday.delete({ where: { id: params.id } });
  invalidateHolidays();
  await audit({
    actor: user,
    action: "DELETE",
    entity: "Holiday",
    entityId: row.id,
    summary: `Видалено свято «${row.name}» (${row.date})`,
  });
  return NextResponse.json({ ok: true });
}
