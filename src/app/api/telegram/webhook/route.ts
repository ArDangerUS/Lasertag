import { NextRequest, NextResponse } from "next/server";
import { handleTelegramUpdate } from "@/lib/telegram";
import { clientIp, rateLimit, tooMany } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

// Telegram sends updates here. Protect with a secret that matches
// TELEGRAM_WEBHOOK_SECRET — або в адресі (?secret=...), як у README, або
// офіційним заголовком X-Telegram-Bot-Api-Secret-Token.
//
// Раніше перевірка пропускалась, якщо секрет не заданий. Тоді будь-хто міг
// надсилати сюди підроблені оновлення і, перебираючи коди броней, прив'язати
// СВІЙ чат до чужої броні — і отримувати повідомлення про чуже свято. Тепер
// без секрету запит не приймається.
export async function POST(req: NextRequest) {
  const expected = (process.env.TELEGRAM_WEBHOOK_SECRET || "").trim();
  if (!expected || expected === "change-me") {
    console.error("TELEGRAM_WEBHOOK_SECRET не задано — вебхук відхиляє запити");
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  const given =
    req.headers.get("x-telegram-bot-api-secret-token") || req.nextUrl.searchParams.get("secret");
  if (given !== expected) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  // Навіть із правильним секретом не даємо перебирати коди броней.
  const gate = rateLimit(`tg:${clientIp(req)}`, 60, 60);
  if (!gate.ok) return tooMany(gate.retryAfterSec, "too many");
  let update: unknown;
  try {
    update = await req.json();
  } catch {
    return NextResponse.json({ ok: true });
  }
  try {
    const result = await handleTelegramUpdate(update);
    return NextResponse.json({ ok: true, result });
  } catch (e) {
    console.error(e);
    return NextResponse.json({ ok: true });
  }
}
