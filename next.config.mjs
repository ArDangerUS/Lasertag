/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "www.lasertag.in.ua" },
    ],
  },
  experimental: {
    // Shared-хостинг обмежує кількість процесів/потоків: збірка в один
    // потік замість "по ядру на кожного" (інакше OS can't spawn worker thread)
    cpus: 1,
    workerThreads: false,
  },
  async headers() {
    return [
      {
        // Базові заголовки для всього: не дозволяємо браузеру «вгадувати» тип
        // файлу (завантажене фото не має шансу виконатись як сторінка) і не
        // зливаємо повну адресу CRM у Referer при переходах назовні.
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
        ],
      },
      {
        // CRM ніколи не можна вбудовувати в iframe (захист від clickjacking)
        source: "/crm/:path*",
        headers: [
          { key: "Content-Security-Policy", value: "frame-ancestors 'none'" },
          { key: "X-Frame-Options", value: "DENY" },
        ],
      },
      {
        // Публічне бронювання можна вбудовувати лише на сайт клієнта
        source: "/",
        headers: [
          {
            key: "Content-Security-Policy",
            value:
              "frame-ancestors 'self' https://lasertag.in.ua https://*.lasertag.in.ua",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
