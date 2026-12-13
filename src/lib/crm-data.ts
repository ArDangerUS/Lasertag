import { prisma } from "./prisma";
import { loadHolidays } from "./holidays-server";
import type { HolidayRow } from "./holidays";

export type CrmBookingItem = {
  id: string;
  activityId: string;
  title: string;
  startMin: number;
  durationMin: number;
  people: number;
  price: number;
  roomId: string | null;
  roomName: string; // "Банкетна «Майнкрафт»" — порожньо, якщо кімнату не призначено
  variantId: string | null;
  variantName: string; // «Гаррі Поттер» — порожньо, якщо сценарій не обрано
};

export type CrmBooking = {
  id: string;
  code: string;
  locationId: string;
  locationName: string;
  date: string;
  status: string;
  source: string;
  customerName: string;
  customerPhone: string;
  comment: string;
  people: number;
  totalPrice: number;
  prepaidAmount: number;
  telegramUsername: string;
  createdByName: string;
  packageId: string | null;
  packageName: string;
  items: CrmBookingItem[];
  addons: { id: string; title: string; qty: number; price: number }[];
};

export async function loadCrmBookings(fromISO: string, toISO: string): Promise<CrmBooking[]> {
  const rows = await prisma.booking.findMany({
    where: { date: { gte: fromISO, lte: toISO } },
    include: {
      location: true,
      items: { orderBy: { startMin: "asc" }, include: { room: true } },
      addons: true,
      createdBy: true,
    },
    orderBy: [{ date: "asc" }],
  });
  return rows.map((b) => ({
    id: b.id,
    code: b.code,
    locationId: b.locationId,
    locationName: b.location.name,
    date: b.date,
    status: b.status,
    source: b.source,
    customerName: b.customerName,
    customerPhone: b.customerPhone,
    comment: b.comment,
    people: b.people,
    totalPrice: b.totalPrice,
    prepaidAmount: b.prepaidAmount,
    telegramUsername: b.telegramUsername,
    createdByName: b.createdBy?.name ?? "",
    packageId: b.packageId,
    packageName: b.packageName,
    items: b.items.map((i) => ({
      id: i.id,
      activityId: i.activityId,
      title: i.title,
      startMin: i.startMin,
      durationMin: i.durationMin,
      people: i.people,
      price: i.price,
      roomId: i.roomId,
      roomName: i.room?.name ?? "",
      variantId: i.variantId,
      variantName: i.variantName,
    })),
    addons: b.addons.map((a) => ({ id: a.id, title: a.title, qty: a.qty, price: a.price })),
  }));
}

export type CrmCatalog = {
  // святкові дні: у браузері за ними рахується «вихідний» тариф
  holidays: HolidayRow[];
  locations: { id: string; name: string; slug: string; openMin: number; closeMin: number; isMobile: boolean }[];
  activities: {
    id: string;
    key: string;
    name: string;
    icon: string;
    category: string; // game | show | room
    perPerson: boolean;
    maxPeople: number;
    extraPersonFee: number;
    // технічна перерва після сеансу (квест: 15 хв на перезбирання кімнати)
    cleanupMin: number;
    // true = лише для CRM, на сайті бронювання не показується
    crmOnly: boolean;
    durationMin: number;
    durationOptions: number[];
    // короткі сеанси, які є лише в CRM (на сайті не показуються)
    crmDurationOptions: number[];
    locationIds: string[];
    // тарифи (для попереднього розрахунку суми прямо у формі)
    prices: { locationId: string | null; durationMin: number | null; weekday: number; weekend: number }[];
    // rooms/arenas per location (parallel groups)
    capacityByLocation: Record<string, number>;
    // mapped physical room ids per location (empty = capacity model)
    roomIdsByLocation: Record<string, string[]>;
    // сценарії (квести): id → назва, з переліком локацій
    variants: { id: string; name: string; locationIds: string[] }[];
  }[];
  addons: { id: string; name: string; price: number }[];
  rooms: { id: string; name: string; locationId: string }[];
  // Комплекси: менеджер обирає один — програма підставляється цілком, ціна
  // фіксована (як на сайті).
  packages: {
    id: string;
    name: string;
    icon: string;
    locationIds: string[];
    maxPeople: number;
    extraPersonFee: number;
    fixedWeekday: number;
    fixedWeekend: number;
    items: { activityId: string; durationMin: number; order: number; parallel: boolean }[];
  }[];
};

export async function loadCrmCatalog(): Promise<CrmCatalog> {
  const holidays = await loadHolidays();
  const [locations, activities, addons, rooms, packages] = await Promise.all([
    prisma.location.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.activity.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      include: {
        locations: { where: { active: true } },
        prices: true,
        rooms: { include: { room: true } },
        variants: {
          where: { active: true },
          orderBy: { sortOrder: "asc" },
          include: { locations: true },
        },
      },
    }),
    prisma.addon.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.room.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    prisma.package.findMany({
      where: { active: true },
      orderBy: { sortOrder: "asc" },
      include: { locations: true, items: { orderBy: { order: "asc" } } },
    }),
  ]);
  return {
    holidays,
    locations: locations.map((l) => ({
      id: l.id,
      name: l.name,
      slug: l.slug,
      openMin: l.openMin,
      closeMin: l.closeMin,
      isMobile: l.isMobile,
    })),
    activities: activities.map((a) => ({
      id: a.id,
      key: a.key,
      name: a.nameUk,
      icon: a.icon,
      category: a.category,
      perPerson: a.perPerson,
      maxPeople: a.maxPeople,
      extraPersonFee: a.extraPersonFee,
      cleanupMin: a.cleanupMin,
      crmOnly: a.crmOnly,
      durationMin: a.durationMin,
      durationOptions: a.durationOptions ? (JSON.parse(a.durationOptions) as number[]) : [],
      crmDurationOptions: a.crmDurationOptions
        ? (JSON.parse(a.crmDurationOptions) as number[])
        : [],
      locationIds: a.locations.map((x) => x.locationId),
      prices: a.prices.map((p) => ({
        locationId: p.locationId,
        durationMin: p.durationMin,
        weekday: p.priceWeekday,
        weekend: p.priceWeekend,
      })),
      capacityByLocation: Object.fromEntries(
        a.locations.map((x) => {
          const mapped = a.rooms.filter((r) => r.room.locationId === x.locationId && r.room.active);
          return [x.locationId, mapped.length || x.capacity];
        })
      ),
      roomIdsByLocation: Object.fromEntries(
        a.locations.map((x) => [
          x.locationId,
          a.rooms.filter((r) => r.room.locationId === x.locationId && r.room.active).map((r) => r.room.id),
        ])
      ),
      variants: a.variants.map((v) => ({
        id: v.id,
        name: v.nameUk,
        locationIds: v.locations.map((l) => l.locationId),
      })),
    })),
    addons: addons.map((a) => ({ id: a.id, name: a.nameUk, price: a.price })),
    rooms: rooms.map((r) => ({ id: r.id, name: r.name, locationId: r.locationId })),
    packages: packages.map((p) => ({
      id: p.id,
      name: p.nameUk,
      icon: p.icon,
      locationIds: p.locations.map((l) => l.locationId),
      maxPeople: p.maxPeople,
      extraPersonFee: p.extraPersonFee,
      fixedWeekday: p.fixedPriceWeekday,
      fixedWeekend: p.fixedPriceWeekend,
      items: p.items.map((i) => ({
        activityId: i.activityId,
        durationMin: i.durationMin,
        order: i.order,
        parallel: i.parallel,
      })),
    })),
  };
}
