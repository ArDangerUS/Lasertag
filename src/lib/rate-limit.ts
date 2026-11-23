import "server-only";
import type { NextRequest } from "next/server";

// Простий лічильник запитів у пам'яті процесу. Сайт крутиться одним
// процесом Node на хостингу, тож спільне сховище (Redis) тут зайве: Map
// цілком тримає навантаження чотирьох локацій.
//
// Обмеження, про які варто знати: лічильники живуть у пам'яті, тож після
// перезапуску (у т.ч. після автодеплою) обнуляються, а якщо процесів стане
// кілька — кожен рахуватиме окремо. Для захисту від перебору паролів і
// спаму заявками цього достатньо; це не заміна фаєрволу.

type Bucket = { count: number; resetAt: number };

const buckets = new Map<string, Bucket>();
let lastSweep = 0;

// Прибираємо протухлі відра, щоб Map не ріс безкінечно.
function sweep(now: number) {
  if (now - lastSweep < 60_000) return;
  lastSweep = now;
  for (const [k, b] of buckets) {
    if (b.resetAt <= now) buckets.delete(k);
  }
}

export type RateLimitResult = { ok: true } | { ok: false; retryAfterSec: number };

/**
 * Дозволяє не більше `limit` звернень за `windowSec` для одного ключа.
 * Ключ — довільний рядок: IP, email, номер телефону тощо.
 */
export function rateLimit(key: string, limit: number, windowSec: number): RateLimitResult {
  const now = Date.now();
  sweep(now);
  const b = buckets.get(key);
  if (!b || b.resetAt <= now) {
    buckets.set(key, { count: 1, resetAt: now + windowSec * 1000 });
    return { ok: true };
  }
  if (b.count >= limit) {
    return { ok: false, retryAfterSec: Math.max(1, Math.ceil((b.resetAt - now) / 1000)) };
  }
  b.count++;
  return { ok: true };
}

/** Знімає лічильник (наприклад, після вдалого входу). */
export function rateLimitReset(key: string): void {
  buckets.delete(key);
}

/**
 * IP відвідувача. Сайт стоїть за проксі хостингу, тож реальна адреса — у
 * x-forwarded-for (перший елемент списку). Якщо заголовків немає, повертаємо
 * "unknown": тоді всі безадресні запити рахуються як один клієнт — для
 * обмеження це безпечніший бік помилки.
 */
export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) {
    const first = fwd.split(",")[0]?.trim();
    if (first) return first;
  }
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Стандартна відповідь «забагато запитів». */
export function tooMany(retryAfterSec: number, message: string) {
  return new Response(JSON.stringify({ error: message }), {
    status: 429,
    headers: {
      "Content-Type": "application/json",
      "Retry-After": String(retryAfterSec),
    },
  });
}
