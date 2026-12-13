// Boot helper for hosting with an ephemeral filesystem (Heroku dynos):
// creates the schema and seeds ONLY when the database is empty, so a
// restart doesn't wipe data that already exists in a persistent DB.
//
// Для вже наповненої бази робиться «доливка» (topUp): нові довідникові
// записи, яких раніше не існувало, додаються без чіпання броней і цін.
import { execSync } from "child_process";
import { PrismaClient } from "@prisma/client";
import { ACTIVITIES, ACTIVITY_ROOMS, ACTIVITY_VARIANTS, ROOMS } from "../src/lib/catalog";
import { DEFAULT_HOLIDAYS } from "../src/lib/holidays";

const prisma = new PrismaClient();

// Ідемпотентні доповнення каталогу для баз, які сідились до появи фічі.
async function topUp() {
  // 1. Сценарії квестів (ActivityVariant з'явився пізніше за решту каталогу).
  const haveVariants = await prisma.activityVariant.count();
  if (haveVariants === 0) {
    const activities = await prisma.activity.findMany({ select: { id: true, key: true } });
    const actByKey = Object.fromEntries(activities.map((a) => [a.key, a.id]));
    const locations = await prisma.location.findMany({ select: { id: true, slug: true } });
    const locBySlug = Object.fromEntries(locations.map((l) => [l.slug, l.id]));
    let added = 0;
    for (const v of ACTIVITY_VARIANTS) {
      if (!actByKey[v.activityKey]) continue;
      await prisma.activityVariant.create({
        data: {
          id: `var-${v.key}`,
          key: v.key,
          activityId: actByKey[v.activityKey],
          nameUk: v.nameUk,
          nameRu: v.nameRu,
          nameEn: v.nameEn,
          sortOrder: v.sortOrder,
          locations: {
            create: v.locationSlugs
              .filter((slug) => locBySlug[slug])
              .map((slug) => ({ locationId: locBySlug[slug] })),
          },
        },
      });
      added++;
    }
    if (added) console.log(`Top-up: added ${added} activity variants.`);
  }

  // 2. Банкетну кімнату тепер можна брати на весь час свята. Розширюємо
  //    список тривалостей, лише якщо його не міняли руками в налаштуваннях.
  const banquet = await prisma.activity.findUnique({ where: { key: "banquet" } });
  if (banquet && banquet.durationOptions.replace(/\s/g, "") === "[30,60]") {
    await prisma.activity.update({
      where: { id: banquet.id },
      data: {
        durationOptions: JSON.stringify([30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330, 360]),
      },
    });
    console.log("Top-up: banquet duration options widened to 6 hours.");
  }

  // 3. Доплата за учасників понад ліміт розваги (квест: +500 за кожного).
  //    Застосовуємо один раз: якщо в жодної розваги ставки ще немає.
  const withFee = await prisma.activity.count({ where: { extraPersonFee: { gt: 0 } } });
  if (withFee === 0) {
    for (const a of ACTIVITIES) {
      if (!a.extraPersonFee) continue;
      const updated = await prisma.activity.updateMany({
        where: { key: a.key },
        data: { extraPersonFee: a.extraPersonFee },
      });
      if (updated.count) console.log(`Top-up: ${a.key} extra person fee = ${a.extraPersonFee}`);
    }
  }

  // 4. Нові розваги з каталогу, яких у базі ще немає (шоу-програми,
  //    майстер-класи). Наявні не чіпаємо — їх могли редагувати в CRM.
  const known = new Set((await prisma.activity.findMany({ select: { key: true } })).map((a) => a.key));
  const missing = ACTIVITIES.filter((a) => !known.has(a.key));
  if (missing.length) {
    const locs = await prisma.location.findMany({ select: { id: true, slug: true } });
    const locBySlug = Object.fromEntries(locs.map((l) => [l.slug, l.id]));
    const rooms = await prisma.room.findMany({ select: { id: true, key: true, locationId: true } });
    const roomByRef = Object.fromEntries(
      rooms.map((r) => {
        const slug = locs.find((l) => l.id === r.locationId)?.slug ?? "";
        return [`${slug}:${r.key}`, r.id];
      })
    );
    for (const a of missing) {
      const act = await prisma.activity.create({
        data: {
          id: `act-${a.key}`,
          key: a.key,
          category: a.category,
          nameUk: a.nameUk,
          nameRu: a.nameRu,
          nameEn: a.nameEn,
          descUk: a.descUk,
          descRu: a.descRu,
          descEn: a.descEn,
          icon: a.icon,
          perPerson: a.perPerson,
          durationMin: a.durationMin,
          durationOptions: a.durationOptions ? JSON.stringify(a.durationOptions) : "",
          cleanupMin: a.cleanupMin ?? 0,
          minPeople: a.minPeople,
          maxPeople: a.maxPeople,
          extraPersonFee: a.extraPersonFee ?? 0,
          crmOnly: a.crmOnly ?? false,
          sortOrder: a.sortOrder,
          active: !a.hidden,
          locations: {
            create: a.locations
              .filter((slug) => locBySlug[slug])
              .map((slug) => ({
                locationId: locBySlug[slug],
                capacity: a.capacities?.[slug] ?? 1,
              })),
          },
          prices: {
            create: a.prices.map((p) => ({
              locationId: p.locationSlug ? locBySlug[p.locationSlug] : null,
              durationMin: p.durationMin ?? null,
              priceWeekday: p.weekday,
              priceWeekend: p.weekend,
            })),
          },
          rooms: {
            create: (ACTIVITY_ROOMS[a.key] ?? [])
              .filter((ref) => roomByRef[ref])
              .map((ref) => ({ roomId: roomByRef[ref] })),
          },
        },
      });
      console.log(`Top-up: added activity ${act.key}`);
    }
  }

  // 4a. Шоу та майстер-класи спершу завели з тривалістю в годину, поки
  //     уточнювали в клієнта. Тепер ставимо фактичні 30/40 хв. Ознака того,
  //     що запис ще не виправляли — стара примітка в описі, тож повторно це
  //     не спрацює навіть якщо тривалість колись повернуть на 60.
  for (const a of ACTIVITIES) {
    if (!a.crmOnly) continue;
    const cur = await prisma.activity.findUnique({ where: { key: a.key } });
    if (!cur || !cur.descUk.includes("бронюється на годину")) continue;
    await prisma.activity.update({
      where: { id: cur.id },
      data: {
        durationMin: a.durationMin,
        descUk: a.descUk,
        descRu: a.descRu,
        descEn: a.descEn,
      },
    });
    console.log(`Top-up: ${a.key} duration ${cur.durationMin} → ${a.durationMin} min`);
  }

  // 5. Кімнати сценаріїв: «Хованки» проводяться на лазертаг-арені, а не в
  //    квест-кімнаті, тож займають саме арену.
  const variantRooms = await prisma.activityVariantRoom.count();
  if (variantRooms === 0) {
    const locs2 = await prisma.location.findMany({ select: { id: true, slug: true } });
    const rooms2 = await prisma.room.findMany({ select: { id: true, key: true, locationId: true } });
    const refOf = (r: { key: string; locationId: string }) =>
      `${locs2.find((l) => l.id === r.locationId)?.slug ?? ""}:${r.key}`;
    let links = 0;
    for (const v of ACTIVITY_VARIANTS) {
      if (!v.roomRefs?.length) continue;
      const variant = await prisma.activityVariant.findUnique({ where: { key: v.key } });
      if (!variant) continue;
      for (const ref of v.roomRefs) {
        const room = rooms2.find((r) => refOf(r) === ref);
        if (!room) continue;
        await prisma.activityVariantRoom.create({
          data: { variantId: variant.id, roomId: room.id },
        });
        links++;
      }
    }
    if (links) console.log(`Top-up: ${links} variant-room links (Хованки → арена).`);
  }

  // 6. DREAM Yellow: квест більше не ділить арену з лазертагом — окрема
  //    кімната, тож обидві розваги можуть іти одночасно.
  const dream = await prisma.location.findUnique({ where: { slug: "dream-yellow" } });
  const quest = await prisma.activity.findUnique({ where: { key: "quest" } });
  if (dream && quest) {
    const existing = await prisma.room.findUnique({
      where: { locationId_key: { locationId: dream.id, key: "quest" } },
    });
    if (!existing) {
      const last = await prisma.room.findFirst({
        where: { locationId: dream.id },
        orderBy: { sortOrder: "desc" },
      });
      const questRoom = await prisma.room.create({
        data: {
          locationId: dream.id,
          key: "quest",
          name: "Квест-кімната",
          sortOrder: (last?.sortOrder ?? 0) + 1,
        },
      });
      const arena = await prisma.room.findUnique({
        where: { locationId_key: { locationId: dream.id, key: "arena" } },
      });
      if (arena) {
        // наявні квест-броні переїжджають у нову кімнату, інакше вони й далі
        // блокували б лазертаг
        const moved = await prisma.bookingItem.updateMany({
          where: { activityId: quest.id, roomId: arena.id },
          data: { roomId: questRoom.id },
        });
        await prisma.activityRoom.deleteMany({
          where: { activityId: quest.id, roomId: arena.id },
        });
        await prisma.room.update({
          where: { id: arena.id },
          data: { name: "Лазертаг-арена", note: "" },
        });
        console.log(`Top-up: DREAM quest room split off (${moved.count} items moved).`);
      }
      await prisma.activityRoom.create({
        data: { activityId: quest.id, roomId: questRoom.id },
      });
    }
  }

  // 7. «Треш» шоу триває 30 хв, а не 40 (уточнення від локацій).
  const trash = await prisma.activity.findUnique({ where: { key: "show-trash" } });
  if (trash && trash.durationMin === 40) {
    await prisma.activity.update({
      where: { id: trash.id },
      data: { durationMin: 30, descUk: "30 хв", descRu: "30 мин", descEn: "30 min" },
    });
    console.log("Top-up: trash show 40 → 30 min.");
  }

  // 8. Нові тарифи фотографа: 1 год — 3000, 2 год — 5000, 3 год — 6500.
  const photo = await prisma.addon.findUnique({ where: { key: "photographer" } });
  if (photo && photo.tiers.replace(/\s/g, "") === '{"1":2500,"2":4000,"3":5500}') {
    await prisma.addon.update({
      where: { id: photo.id },
      data: { price: 3000, tiers: JSON.stringify({ 1: 3000, 2: 5000, 3: 6500 }) },
    });
    console.log("Top-up: photographer tiers 3000 / 5000 / 6500.");
  }

  // 9. Лабіринт «Хранитель Тіней» проходить у лазертаг-лабіринті (арені) —
  //    квест-зона в цей час вільна. Раніше кімнат у нього не було зовсім,
  //    тож він рахувався за ліміт паралельних груп.
  const mazeAct = await prisma.activity.findUnique({ where: { key: "maze" } });
  if (mazeAct) {
    const have = await prisma.activityRoom.count({ where: { activityId: mazeAct.id } });
    if (have === 0) {
      const locs3 = await prisma.location.findMany({ select: { id: true, slug: true } });
      const rooms3 = await prisma.room.findMany({ select: { id: true, key: true, locationId: true } });
      const refOf3 = (r: { key: string; locationId: string }) =>
        `${locs3.find((l) => l.id === r.locationId)?.slug ?? ""}:${r.key}`;
      let added = 0;
      for (const ref of ACTIVITY_ROOMS.maze ?? []) {
        const room = rooms3.find((r) => refOf3(r) === ref);
        if (!room) continue;
        await prisma.activityRoom.create({ data: { activityId: mazeAct.id, roomId: room.id } });
        added++;
      }
      if (added) console.log(`Top-up: maze → ${added} lasertag arenas.`);
    }
  }

  // 10. Короткі сеанси 10/20 хв — лише в CRM (лазертаг, неотрек, пазли,
  //     гра в кальмара, лазерний лабіринт). Ціни менеджер вписує сам у
  //     налаштуваннях; поки їх немає, рахується за тарифом 30 хв.
  for (const a of ACTIVITIES) {
    if (!a.crmDurationOptions?.length) continue;
    const cur = await prisma.activity.findUnique({ where: { key: a.key } });
    if (!cur || cur.crmDurationOptions) continue;
    await prisma.activity.update({
      where: { id: cur.id },
      data: { crmDurationOptions: JSON.stringify(a.crmDurationOptions) },
    });
    console.log(`Top-up: ${a.key} CRM durations ${a.crmDurationOptions.join("/")} min`);
  }

  // 11. Святкові дні переїхали з коду в базу, щоб адміністратор міг їх
  //     правити сам. Заповнюємо чинним переліком, якщо таблиця порожня.
  const holidayCount = await prisma.holiday.count();
  if (holidayCount === 0) {
    await prisma.holiday.createMany({ data: DEFAULT_HOLIDAYS });
    console.log(`Top-up: ${DEFAULT_HOLIDAYS.length} holidays added.`);
  }

  // 12. Банкетні зали Городка: у клубі вони звуться «Каюта 1…7», кожна зі
  //     своєю тематикою. Ключі лишаємо старі (на них зав'язані наявні
  //     броні), міняємо лише назви й порядок.
  const gorodok = await prisma.location.findUnique({ where: { slug: "gorodok" } });
  if (gorodok) {
    const order = GORODOK_BANQUETS.map((r) => r.key);
    const rooms = await prisma.room.findMany({
      where: { locationId: gorodok.id, key: { in: order } },
    });
    const stale = rooms.find((r) => r.key === "banquet-kayuta-2" && r.name === "Банкетна «Каюта 2»");
    if (stale && rooms.length === order.length) {
      const base = Math.min(...rooms.map((r) => r.sortOrder));
      for (let i = 0; i < GORODOK_BANQUETS.length; i++) {
        const want = GORODOK_BANQUETS[i];
        await prisma.room.update({
          where: { locationId_key: { locationId: gorodok.id, key: want.key } },
          data: { name: want.name, sortOrder: base + i },
        });
      }
      console.log("Top-up: Gorodok banquet rooms renamed to Каюта 1–7.");
    }
  }
}

// Городок: «Каюта N» + тематика. Порядок = порядок у клубі.
const GORODOK_BANQUETS = ROOMS.filter(
  (r) => r.loc === "gorodok" && r.key.startsWith("banquet-")
);

async function main() {
  let users = 0;
  try {
    users = await prisma.user.count();
  } catch {
    // table doesn't exist yet — treat as empty
  }
  if (users > 0) {
    console.log("DB already has data — skipping seed.");
    await topUp();
    return;
  }
  console.log("Empty database — running seed…");
  execSync("npx tsx prisma/seed.ts", { stdio: "inherit" });
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
