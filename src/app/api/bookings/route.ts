import { NextRequest, NextResponse } from "next/server";
import { createBooking, createBookingSchema } from "@/lib/booking-create";
import { notifyManagersNewBooking } from "@/lib/telegram";

export const dynamic = "force-dynamic";

// Public endpoint: booking submitted from the website.
//
// УВАГА: все, що приходить сюди, надсилає браузер відвідувача, тобто будь-хто.
// Ціни, кімнати, статус і аванс тут не приймаються в принципі — їх рахує або
// призначає сервер. createBooking робить ту саму перевірку ще раз (actor =
// null ⇒ недовірений виклик), але зрізаємо поля вже на вході, щоб вони навіть
// не доходили до логіки.
export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const parsed = createBookingSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const input = {
    ...parsed.data,
    // сайт не може ні підтвердити бронь сам, ні записати собі аванс
    source: "SITE" as const,
    status: "NEW" as const,
    prepaidAmount: 0,
    // ціну комплексу рахує сервер за packageId
    packagePrice: undefined,
    // з позиції лишаємо тільки те, що справді обирає клієнт
    items: parsed.data.items.map((i) => ({
      activityId: i.activityId,
      startMin: i.startMin,
      durationMin: i.durationMin,
      people: i.people,
      ...(i.variantId ? { variantId: i.variantId } : {}),
    })),
  };

  try {
    const booking = await createBooking(input, null);
    // Fire-and-forget manager notification.
    notifyManagersNewBooking(booking.id).catch(() => {});
    return NextResponse.json({
      ok: true,
      code: booking.code,
      id: booking.id,
      total: booking.totalPrice,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e?.message || "Помилка створення" }, { status: 400 });
  }
}
