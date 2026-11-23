import { NextRequest, NextResponse } from "next/server";
import { authenticate, createSession } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { clientIp, rateLimit, rateLimitReset, tooMany } from "@/lib/rate-limit";
import { authSecretProblem } from "@/lib/auth-secret";
import { z } from "zod";

export const dynamic = "force-dynamic";

const schema = z.object({ email: z.string().email(), password: z.string().min(1) });

export async function POST(req: NextRequest) {
  // Без надійного ключа підпису сесію створювати не можна — інакше її міг би
  // підробити будь-хто. Кажемо про це прямо, а не падаємо з 500.
  const keyProblem = authSecretProblem();
  if (keyProblem) {
    return NextResponse.json(
      { error: `Вхід тимчасово недоступний: ${keyProblem}. Зверніться до розробника.` },
      { status: 503 }
    );
  }

  // Без обмеження пароль можна було підбирати нескінченно. Рахуємо і по IP
  // (один нападник), і по email (перебір одного акаунта з різних адрес).
  const ip = clientIp(req);
  const ipGate = rateLimit(`login:ip:${ip}`, 10, 15 * 60);
  if (!ipGate.ok) {
    return tooMany(ipGate.retryAfterSec, "Забагато спроб входу. Спробуйте за кілька хвилин.");
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }
  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Введіть email та пароль" }, { status: 400 });
  }
  const emailKey = `login:email:${parsed.data.email.toLowerCase().trim()}`;
  const emailGate = rateLimit(emailKey, 8, 15 * 60);
  if (!emailGate.ok) {
    return tooMany(
      emailGate.retryAfterSec,
      "Забагато невдалих спроб для цього акаунта. Зачекайте кілька хвилин."
    );
  }

  const user = await authenticate(parsed.data.email, parsed.data.password);
  if (!user) {
    return NextResponse.json({ error: "Невірний email або пароль" }, { status: 401 });
  }
  // Пароль правильний — свої ж спроби не мають заважати далі працювати.
  rateLimitReset(emailKey);
  await createSession(user);
  await audit({ actor: user, action: "LOGIN", entity: "User", entityId: user.id, summary: `Вхід: ${user.email}` });
  return NextResponse.json({ ok: true, role: user.role });
}
