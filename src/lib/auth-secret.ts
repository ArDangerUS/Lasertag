// Ключ, яким підписуються сесії CRM. Винесено окремо, бо потрібен і в
// middleware (Edge), і в серверному коді, а middleware не можна імпортувати
// модулі з "server-only".
//
// Чому це важливо: раніше, якщо AUTH_SECRET не задано, код мовчки брав
// запасний ключ, зашитий у вихідники. Будь-хто, хто бачив репозиторій, міг
// цим ключем підписати собі токен із роллю ADMIN і зайти в CRM як
// адміністратор — без пароля. Тому в продакшні порожній або шаблонний ключ
// тепер не приймається взагалі: CRM краще не працюватиме, ніж пускатиме
// чужих. Публічний сайт бронювання від цього не залежить і працює далі.

const PLACEHOLDERS = new Set([
  "dev-insecure-secret-change-me",
  "change-me-in-production-please-use-a-long-random-string",
  "change-me",
  "secret",
]);

const DEV_FALLBACK = "dev-insecure-secret-change-me";

/**
 * Повертає опис проблеми з ключем або null, якщо все гаразд.
 * У dev порожній ключ допустимий — там підставляється запасний.
 */
export function authSecretProblem(): string | null {
  const s = (process.env.AUTH_SECRET || "").trim();
  if (process.env.NODE_ENV !== "production") return null;
  if (!s) return "AUTH_SECRET не задано на сервері";
  if (PLACEHOLDERS.has(s)) return "AUTH_SECRET лишився шаблонним — замініть на випадковий рядок";
  if (s.length < 24) return "AUTH_SECRET закороткий — потрібно щонайменше 24 символи";
  return null;
}

/** Ключ для підпису/перевірки токенів. Кидає помилку, якщо ключ непридатний. */
export function authSecretKey(): Uint8Array {
  const problem = authSecretProblem();
  if (problem) throw new Error(problem);
  const s = (process.env.AUTH_SECRET || "").trim() || DEV_FALLBACK;
  return new TextEncoder().encode(s);
}
