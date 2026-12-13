"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

type Price = {
  id: string;
  locationId: string | null; // null = базова ціна для всіх локацій
  locationName: string;
  durationMin: number | null;
  priceWeekday: number;
  priceWeekend: number;
};
type Loc = { id: string; name: string };
type LocLink = { locationId: string; capacity: number };

// Сценарій розваги: у квест-кімнаті кілька квестів, і набір різний по локаціях.
type VariantRow = {
  id: string;
  nameUk: string;
  nameRu: string;
  nameEn: string;
  active: boolean;
  locationIds: string[];
};

type Act = {
  id: string;
  key: string;
  nameUk: string;
  nameRu: string;
  nameEn: string;
  icon: string;
  active: boolean;
  variants: VariantRow[];
  photoUrl: string; // "" = немає завантаженого фото (сайт бере /activities/<key>.jpg)
  perPerson: boolean;
  minPeople: number;
  maxPeople: number;
  cleanupMin: number;
  // дозволені тривалості (лазертаг 30/60) — щоб ціну додавати на потрібну
  durationOptions: number[];
  // короткі сеанси лише для CRM (10/20 хв) — на сайті їх не видно
  crmDurationOptions: number[];
  // грн за кожного учасника понад maxPeople; 0 = більшу групу не приймаємо
  extraPersonFee: number;
  // true = лише для CRM: на сайті бронювання розваги не видно
  crmOnly: boolean;
  locations: LocLink[];
  prices: Price[];
};

type AddonRow = {
  id: string;
  key: string;
  nameUk: string;
  nameRu: string;
  nameEn: string;
  subUk: string;
  active: boolean;
  price: number; // 0 = «ціна уточнюється»
  tiers: Record<string, number> | null; // кількість (год) -> ціна
  photoUrl: string; // "" = фото не завантажене через CRM
  filePhoto: string; // готовий файл public/addons/<key>.* ("" = немає)
};

type PkgItem = { activityId: string; durationMin: number; parallel: boolean };

type PkgRow = {
  id: string;
  nameUk: string;
  nameRu: string;
  nameEn: string;
  icon: string;
  active: boolean;
  locationIds: string[];
  maxPeople: number;
  extraPersonFee: number; // 0 = 10% від ціни комплексу
  fixedPriceWeekday: number;
  fixedPriceWeekend: number;
  perksUk: string;
  perksRu: string;
  perksEn: string;
  items: PkgItem[];
};

type ActivityOption = {
  id: string;
  name: string;
  icon: string;
  locationIds: string[];
  durationMin: number;
};

const UNLIMITED = 999; // maxPeople 999 = без обмежень

export default function SettingsClient({
  activities,
  locations,
  addons,
  packages,
  activityOptions,
}: {
  activities: Act[];
  locations: Loc[];
  addons: AddonRow[];
  packages: PkgRow[];
  activityOptions: ActivityOption[];
}) {
  const [tab, setTab] = useState<"acts" | "addons" | "packages" | "holidays">("acts");
  const [showCreate, setShowCreate] = useState(false);
  const router = useRouter();

  const tabCls = (on: boolean) =>
    `rounded-full px-4 py-2 text-[13px] font-bold transition ${
      on ? "bg-[#56EF02] text-[#1A1A1A]" : "bg-[#0e0e0e] text-[#ccc] ring-1 ring-[#333]"
    }`;

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-card bg-[#161616] p-6">
        {/* tab switcher */}
        <div className="mb-4 flex gap-2">
          <button onClick={() => { setTab("acts"); setShowCreate(false); }} className={tabCls(tab === "acts")}>
            🎯 Розваги
          </button>
          <button onClick={() => { setTab("addons"); setShowCreate(false); }} className={tabCls(tab === "addons")}>
            🎁 Додаткові послуги
          </button>
          <button onClick={() => { setTab("packages"); setShowCreate(false); }} className={tabCls(tab === "packages")}>
            🎉 Комплекси
          </button>
          <button onClick={() => { setTab("holidays"); setShowCreate(false); }} className={tabCls(tab === "holidays")}>
            📅 Свята
          </button>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex-1">
            {tab === "acts" ? (
              <>
                <h2 className="text-[18px] font-extrabold">Розваги і ціни</h2>
                <p className="text-[13px] text-[#888]">
                  Ціни (будні / вихідні), назви 3 мовами, локації та кількість кімнат/арен на кожній
                  (скільки груп паралельно), розмір груп. «∞» = без обмежень. Порядок розваг —
                  у кнопці «↕ Порядок розваг» нижче. Кожна зміна — у журналі.
                </p>
              </>
            ) : tab === "addons" ? (
              <>
                <h2 className="text-[18px] font-extrabold">Додаткові послуги</h2>
                <p className="text-[13px] text-[#888]">
                  Блок «Додайте до свята» на сайті: ціни, назви 3 мовами і фото. Плитки з фото сайт
                  показує першим рядом, без фото — далі. Ціна 0 = «ціна уточнюється».
                </p>
              </>
            ) : tab === "holidays" ? (
              <>
                <h2 className="text-[18px] font-extrabold">Святкові дні</h2>
                <p className="text-[13px] text-[#888]">
                  У ці дні діє вихідний (вищий) тариф — так само, як у пʼятницю, суботу та
                  неділю. Перелік час від часу змінює закон, тож тримайте його тут актуальним.
                  Великдень і Трійця рухомі: їхні дати рахуються автоматично щороку.
                </p>
              </>
            ) : (
              <>
                <h2 className="text-[18px] font-extrabold">Комплекси</h2>
                <p className="text-[13px] text-[#888]">
                  «Комплексні пропозиції» на сайті: локація, ціни (будні/вихідні), склад і порядок
                  розваг, включена кількість учасників та доплата за кожного наступного (0 = 10% від
                  ціни). Перелік пунктів — по одному в рядку.
                </p>
              </>
            )}
          </div>
          <button
            onClick={() => setShowCreate((s) => !s)}
            hidden={tab === "holidays"}
            className="rounded-full bg-[#56EF02] px-4 py-2.5 text-[13px] font-bold text-[#1A1A1A]"
          >
            {showCreate
              ? "Скасувати"
              : tab === "acts"
                ? "+ Нова розвага"
                : tab === "addons"
                  ? "+ Нова послуга"
                  : "+ Новий комплекс"}
          </button>
        </div>
        {showCreate && tab === "acts" && (
          <CreateActivityForm locations={locations} onDone={() => setShowCreate(false)} />
        )}
        {showCreate && tab === "addons" && <CreateAddonForm onDone={() => setShowCreate(false)} />}
        {showCreate && tab === "packages" && (
          <CreatePackageForm locations={locations} onDone={() => setShowCreate(false)} />
        )}
      </div>

      {tab === "acts" && <OrderBlock activities={activities} />}
      {tab === "acts" &&
        activities.map((a) => <ActivityCard key={a.id} act={a} locations={locations} />)}
      {tab === "addons" && addons.map((a) => <AddonCard key={a.id} addon={a} />)}
      {tab === "packages" &&
        packages.map((p) => (
          <PackageCard key={p.id} pkg={p} locations={locations} activityOptions={activityOptions} />
        ))}
      {tab === "holidays" && <HolidaysBlock />}
    </div>
  );
}

/* ---------------- create addon form ---------------- */

function CreateAddonForm({ onDone }: { onDone: () => void }) {
  const router = useRouter();
  const [nameUk, setNameUk] = useState("");
  const [nameRu, setNameRu] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [subUk, setSubUk] = useState("");
  const [price, setPrice] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const inputCls = "w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white";

  async function create() {
    setError("");
    if (!nameUk.trim()) return setError("Вкажіть назву (укр)");
    const p = price.trim() === "" ? 0 : parseInt(price, 10);
    if (!Number.isFinite(p) || p < 0) return setError("Перевірте ціну");
    setBusy(true);
    try {
      const res = await fetch("/api/crm/addons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nameUk, nameRu, nameEn, subUk, price: p }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      onDone();
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-[#2a2a2a] bg-[#0e0e0e] p-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <input placeholder="Назва (укр) *" value={nameUk} onChange={(e) => setNameUk(e.target.value)} className={inputCls} />
        <input placeholder="Назва (рос)" value={nameRu} onChange={(e) => setNameRu(e.target.value)} className={inputCls} />
        <input placeholder="Назва (англ)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} className={inputCls} />
      </div>
      <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-3">
        <input
          placeholder="Короткий опис (укр), напр. «2 години · 1 аніматор»"
          value={subUk}
          onChange={(e) => setSubUk(e.target.value)}
          className={`${inputCls} md:col-span-2`}
        />
        <input
          placeholder="Ціна, грн (0 = «ціна уточнюється»)"
          value={price}
          onChange={(e) => setPrice(e.target.value)}
          inputMode="numeric"
          className={inputCls}
        />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button
          onClick={create}
          disabled={busy}
          className="rounded-full bg-[#56EF02] px-5 py-2.5 text-[13px] font-bold text-[#1A1A1A] disabled:opacity-60"
        >
          Створити послугу
        </button>
        <span className="text-[12px] text-[#888]">Фото можна буде завантажити в картці після створення.</span>
        {error && <span className="text-[12px] text-[#ff6b6b]">{error}</span>}
      </div>
    </div>
  );
}

/* ---------------- create form ---------------- */

function CreateActivityForm({ locations, onDone }: { locations: Loc[]; onDone: () => void }) {
  const router = useRouter();
  const [nameUk, setNameUk] = useState("");
  const [nameRu, setNameRu] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [icon, setIcon] = useState("🎈");
  const [category, setCategory] = useState<"game" | "show" | "room">("game");
  const [perPerson, setPerPerson] = useState(false);
  const [flexible, setFlexible] = useState(false);
  const [durationMin, setDurationMin] = useState("60");
  const [priceWeekday, setPriceWeekday] = useState("");
  const [priceWeekend, setPriceWeekend] = useState("");
  const [price30Weekday, setPrice30Weekday] = useState("");
  const [price30Weekend, setPrice30Weekend] = useState("");
  const [locs, setLocs] = useState<Record<string, number>>({}); // locationId -> capacity
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function create() {
    setError("");
    const wd = parseInt(priceWeekday, 10);
    const we = parseInt(priceWeekend, 10);
    if (!nameUk.trim()) return setError("Вкажіть назву (укр)");
    if (!Number.isFinite(wd) || !Number.isFinite(we)) return setError("Вкажіть ціни (будні та вихідні)");
    const chosen = Object.entries(locs);
    if (!chosen.length) return setError("Оберіть хоча б одну локацію");
    setBusy(true);
    try {
      const res = await fetch("/api/crm/activities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameUk,
          nameRu,
          nameEn,
          icon: icon || "🎈",
          category,
          perPerson,
          flexible,
          durationMin: parseInt(durationMin, 10) || 60,
          priceWeekday: wd,
          priceWeekend: we,
          ...(flexible && price30Weekday !== "" ? { price30Weekday: parseInt(price30Weekday, 10) || 0 } : {}),
          ...(flexible && price30Weekend !== "" ? { price30Weekend: parseInt(price30Weekend, 10) || 0 } : {}),
          locations: chosen.map(([locationId, capacity]) => ({ locationId, capacity })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      onDone();
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  const inputCls = "w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white";

  return (
    <div className="mt-4 rounded-xl border border-[#2a2a2a] bg-[#0e0e0e] p-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-4">
        <input placeholder="Назва (укр) *" value={nameUk} onChange={(e) => setNameUk(e.target.value)} className={inputCls} />
        <input placeholder="Назва (рос)" value={nameRu} onChange={(e) => setNameRu(e.target.value)} className={inputCls} />
        <input placeholder="Назва (англ)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} className={inputCls} />
        <div className="flex gap-2">
          <input placeholder="🎈" value={icon} onChange={(e) => setIcon(e.target.value)} className={`${inputCls} w-16 text-center`} title="Іконка (емодзі)" />
          <select value={category} onChange={(e) => setCategory(e.target.value as any)} className={inputCls}>
            <option value="game">Розвага</option>
            <option value="show">Шоу</option>
            <option value="room">Кімната</option>
          </select>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-4 text-[13px] text-[#ccc]">
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={perPerson} onChange={(e) => setPerPerson(e.target.checked)} />
          ціна за людину (інакше — за компанію)
        </label>
        <label className="flex cursor-pointer items-center gap-2">
          <input type="checkbox" checked={flexible} onChange={(e) => setFlexible(e.target.checked)} />
          гнучка тривалість 30/60 хв (слоти з обʼєднанням)
        </label>
        {!flexible && (
          <span className="flex items-center gap-2">
            тривалість, хв:
            <input type="number" value={durationMin} onChange={(e) => setDurationMin(e.target.value)} className={`${inputCls} w-20`} />
          </span>
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">{flexible ? "60 хв · будні" : "Ціна · будні"}</div>
          <input type="number" value={priceWeekday} onChange={(e) => setPriceWeekday(e.target.value)} className={inputCls} />
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">{flexible ? "60 хв · вихідні" : "Ціна · вихідні"}</div>
          <input type="number" value={priceWeekend} onChange={(e) => setPriceWeekend(e.target.value)} className={inputCls} />
        </div>
        {flexible && (
          <>
            <div>
              <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">30 хв · будні</div>
              <input type="number" value={price30Weekday} onChange={(e) => setPrice30Weekday(e.target.value)} placeholder="½ від години" className={inputCls} />
            </div>
            <div>
              <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">30 хв · вихідні</div>
              <input type="number" value={price30Weekend} onChange={(e) => setPrice30Weekend(e.target.value)} placeholder="½ від години" className={inputCls} />
            </div>
          </>
        )}
      </div>

      <div className="mt-3">
        <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">Локації та кількість кімнат</div>
        <div className="flex flex-wrap gap-2">
          {locations.map((l) => {
            const on = l.id in locs;
            return (
              <span key={l.id} className="flex items-center gap-1">
                <button
                  onClick={() =>
                    setLocs((m) => {
                      const next = { ...m };
                      if (on) delete next[l.id];
                      else next[l.id] = 1;
                      return next;
                    })
                  }
                  className="rounded-full px-3.5 py-1.5 text-[12px] font-semibold"
                  style={{
                    background: on ? "#56EF02" : "#161616",
                    color: on ? "#111" : "#bbb",
                    border: `1px solid ${on ? "#56EF02" : "#333"}`,
                  }}
                >
                  {l.name}
                </button>
                {on && (
                  <input
                    type="number"
                    min={1}
                    value={locs[l.id]}
                    onChange={(e) =>
                      setLocs((m) => ({ ...m, [l.id]: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    title="Кімнат/арен (паралельних груп)"
                    className="w-14 rounded-lg border border-[#333] bg-[#161616] px-2 py-1 text-center text-[12px] text-white"
                  />
                )}
              </span>
            );
          })}
        </div>
      </div>

      {error && <div className="mt-3 text-[13px] text-[#ff8a5c]">{error}</div>}
      <div className="mt-3 flex justify-end">
        <button
          onClick={create}
          disabled={busy}
          className="rounded-full bg-[#56EF02] px-5 py-2.5 text-[13px] font-bold text-[#1A1A1A] disabled:opacity-60"
        >
          {busy ? "Створення…" : "Створити розвагу"}
        </button>
      </div>
    </div>
  );
}

/* ---------------- порядок розваг ----------------
   Окремий компактний список: перетягуванням або ▲▼ розваги міняються
   місцями ЛОКАЛЬНО, а в базу порядок іде одним запитом по кнопці — інакше
   кожен клік писав би окремий рядок у журнал. */
function OrderBlock({ activities }: { activities: Act[] }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [ids, setIds] = useState<string[]>(activities.map((a) => a.id));
  const [busy, setBusy] = useState(false);
  const dragFrom = useRef<number | null>(null);

  const saved = activities.map((a) => a.id);
  const dirty = ids.length === saved.length && ids.some((id, i) => id !== saved[i]);
  const byId = new Map(activities.map((a) => [a.id, a]));

  const move = (i: number, dir: -1 | 1) => {
    const j = i + dir;
    if (j < 0 || j >= ids.length) return;
    setIds((xs) => {
      const next = [...xs];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  };
  const dropAt = (to: number) => {
    const from = dragFrom.current;
    dragFrom.current = null;
    if (from == null || from === to) return;
    setIds((xs) => {
      const next = [...xs];
      const [row] = next.splice(from, 1);
      next.splice(to, 0, row);
      return next;
    });
  };

  async function save() {
    setBusy(true);
    try {
      const res = await fetch("/api/crm/activities/reorder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ids }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Помилка");
      router.refresh();
    } catch (e: any) {
      alert(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-card bg-[#161616] p-6">
      <div className="flex flex-wrap items-center gap-3">
        <button
          onClick={() => {
            setIds(activities.map((a) => a.id));
            setOpen((o) => !o);
          }}
          className="rounded-full bg-[#0e0e0e] px-4 py-2 text-[13px] font-bold text-[#ccc] ring-1 ring-[#333]"
        >
          {open ? "Згорнути порядок розваг" : "↕ Порядок розваг"}
        </button>
        <span className="text-[12px] text-[#777]">
          у цьому порядку розваги стоять колонками в календарі та плитками на сайті
        </span>
        {open && dirty && (
          <div className="ml-auto flex items-center gap-2">
            <button
              onClick={() => setIds(activities.map((a) => a.id))}
              className="rounded-full border border-[#333] px-3 py-1.5 text-[12px] text-[#bbb]"
            >
              Скинути
            </button>
            <button
              onClick={save}
              disabled={busy}
              className="rounded-full bg-[#56EF02] px-4 py-2 text-[13px] font-bold text-[#1A1A1A] disabled:opacity-60"
            >
              {busy ? "Збереження…" : "Зберегти порядок"}
            </button>
          </div>
        )}
      </div>

      {open && (
        <>
          <p className="mt-3 text-[11px] text-[#777]">
            Перетягніть рядок мишкою або скористайтесь ▲▼. Зміни зберігаються одним натисканням —
            у журналі буде один запис, а не по одному на кожну перестановку.
          </p>
          <div className="mt-2 flex flex-col gap-1">
            {ids.map((id, i) => {
              const a = byId.get(id);
              if (!a) return null;
              return (
                <div
                  key={id}
                  draggable
                  onDragStart={() => (dragFrom.current = i)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => dropAt(i)}
                  className="flex cursor-grab items-center gap-2 rounded-lg bg-[#0e0e0e] px-3 py-1.5 active:cursor-grabbing"
                >
                  <span className="text-[13px] text-[#555]">≡</span>
                  <span className="w-6 text-[12px] text-[#666]">{i + 1}.</span>
                  <span className="text-[15px]">{a.icon}</span>
                  <span className="truncate text-[13px] text-[#ddd]">{a.nameUk}</span>
                  {a.crmOnly && (
                    <span className="rounded-full bg-[#b6791b]/20 px-2 py-0.5 text-[10px] font-bold text-[#e0a03a]">
                      CRM
                    </span>
                  )}
                  {!a.active && <span className="text-[11px] text-[#777]">прихована</span>}
                  <span className="ml-auto flex items-center gap-0.5">
                    <button
                      onClick={() => move(i, -1)}
                      disabled={i === 0}
                      className="h-6 w-6 rounded text-[12px] text-[#888] hover:bg-[#1f1f1f] hover:text-white disabled:opacity-25"
                    >
                      ▲
                    </button>
                    <button
                      onClick={() => move(i, 1)}
                      disabled={i === ids.length - 1}
                      className="h-6 w-6 rounded text-[12px] text-[#888] hover:bg-[#1f1f1f] hover:text-white disabled:opacity-25"
                    >
                      ▼
                    </button>
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

function ActivityCard({ act, locations }: { act: Act; locations: Loc[] }) {
  const router = useRouter();
  const [active, setActive] = useState(act.active);
  const [crmOnly, setCrmOnly] = useState(act.crmOnly);
  const [names, setNames] = useState({ uk: act.nameUk, ru: act.nameRu, en: act.nameEn });
  // Numeric fields are kept as strings so the user can clear them completely
  // while typing; an empty field falls back to the last saved value.
  const [saved, setSaved] = useState({
    min: act.minPeople,
    max: act.maxPeople,
    cleanup: act.cleanupMin,
    extra: act.extraPersonFee,
  });
  const [group, setGroup] = useState({
    min: String(act.minPeople),
    max: String(act.maxPeople),
    cleanup: String(act.cleanupMin),
    extra: String(act.extraPersonFee),
  });
  // locationId -> capacity (rooms/arenas at that location)
  const [locCaps, setLocCaps] = useState<Record<string, number>>(
    Object.fromEntries(act.locations.map((l) => [l.locationId, l.capacity]))
  );
  const [prices, setPrices] = useState(
    act.prices.map((p) => ({ ...p, wdStr: String(p.priceWeekday), weStr: String(p.priceWeekend) }))
  );
  // Короткі сеанси лише для CRM (10/20 хв): на сайті їх не видно, менеджер
  // ставить вручну. Зберігаються разом із рештою полів розваги.
  const [crmDurations, setCrmDurations] = useState<number[]>(act.crmDurationOptions);
  const [crmDurStr, setCrmDurStr] = useState(act.crmDurationOptions.join(", "));
  const [savedFlash, setSavedFlash] = useState("");
  const [busy, setBusy] = useState(false);
  // фото: photoUrl = завантажене через CRM; інакше сайт показує /activities/<key>.jpg
  const [photoUrl, setPhotoUrl] = useState(act.photoUrl);
  const [previewBroken, setPreviewBroken] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const previewSrc = photoUrl || `/activities/${act.key}.jpg`;

  function flash(msg: string) {
    setSavedFlash(msg);
    setTimeout(() => setSavedFlash(""), 1800);
  }

  const parseOr = (s: string, fallback: number) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  // Окрема ціна для локації: лазертаг на Нивках і в Городку може коштувати
  // по-різному. Рядок із локацією перекриває базовий.
  const [newPrice, setNewPrice] = useState({ locationId: "", durationMin: "", wd: "", we: "" });
  const [addingPrice, setAddingPrice] = useState(false);
  // всі тривалості, на які можна задати тариф: з сайту + короткі сеанси CRM
  const durationChoices = act.durationOptions.length
    ? [...new Set([...act.durationOptions, ...crmDurations])].sort((a, b) => a - b)
    : [];
  const dur = newPrice.durationMin === "" ? null : Number(newPrice.durationMin);
  // локації, де розвага є і де ще немає власної ціни на цю тривалість
  const priceLocOptions = locations.filter((l) => {
    if (!act.locations.some((x) => x.locationId === l.id)) return false;
    return !prices.some((p) => p.locationId === l.id && (p.durationMin ?? null) === dur);
  });
  // базову ціну (для всіх локацій) на цю тривалість ще не задано
  const baseFree = !prices.some((p) => p.locationId == null && (p.durationMin ?? null) === dur);

  async function addPrice() {
    const wd = parseInt(newPrice.wd, 10);
    const we = parseInt(newPrice.we, 10);
    if (!Number.isFinite(wd) || !Number.isFinite(we)) {
      flash("Вкажіть обидві ціни");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/crm/prices", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          activityId: act.id,
          locationId: newPrice.locationId || null, // порожньо = для всіх локацій
          durationMin: dur,
          priceWeekday: wd,
          priceWeekend: we,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Помилка");
      setNewPrice({ locationId: "", durationMin: "", wd: "", we: "" });
      setAddingPrice(false);
      flash("Ціну додано ✓");
      router.refresh();
    } catch (e: any) {
      flash(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function removePrice(id: string, label: string) {
    if (!confirm(`Прибрати окрему ціну для «${label}»? Діятиме базова.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/prices/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Помилка");
      flash("Прибрано ✓");
      router.refresh();
    } catch (e: any) {
      flash(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function savePrice(idx: number) {
    const p = prices[idx];
    const weekday = parseOr(p.wdStr, p.priceWeekday);
    const weekend = parseOr(p.weStr, p.priceWeekend);
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/prices/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ priceWeekday: weekday, priceWeekend: weekend }),
      });
      if (!res.ok) throw new Error();
      setPrices((ps) =>
        ps.map((x, i) =>
          i === idx
            ? { ...x, priceWeekday: weekday, priceWeekend: weekend, wdStr: String(weekday), weStr: String(weekend) }
            : x
        )
      );
      flash("Ціну збережено ✓");
    } catch {
      flash("Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function saveActivity() {
    const min = Math.max(1, parseOr(group.min, saved.min));
    const max = Math.max(1, parseOr(group.max, saved.max));
    const cleanup = parseOr(group.cleanup, saved.cleanup);
    const extra = parseOr(group.extra, saved.extra);
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/activities/${act.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          active,
          crmOnly,
          nameUk: names.uk,
          nameRu: names.ru,
          nameEn: names.en,
          minPeople: min,
          maxPeople: max,
          cleanupMin: cleanup,
          extraPersonFee: extra,
          ...(act.durationOptions.length ? { crmDurationOptions: crmDurations } : {}),
          locations: Object.entries(locCaps).map(([locationId, capacity]) => ({
            locationId,
            capacity,
          })),
        }),
      });
      if (!res.ok) throw new Error();
      setSaved({ min, max, cleanup, extra });
      setGroup({
        min: String(min),
        max: String(max),
        cleanup: String(cleanup),
        extra: String(extra),
      });
      flash("Збережено ✓");
    } catch {
      flash("Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhoto(file: File) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/crm/activities/${act.id}/photo`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      setPhotoUrl(data.photoUrl);
      setPreviewBroken(false);
      flash("Фото збережено ✓");
    } catch (e: any) {
      alert(e?.message || "Помилка завантаження");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removePhoto() {
    if (!confirm(`Видалити завантажене фото «${act.nameUk}»? Сайт повернеться до стандартного фото, якщо воно є.`))
      return;
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/activities/${act.id}/photo`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      setPhotoUrl("");
      setPreviewBroken(false);
      flash("Фото видалено ✓");
    } catch (e: any) {
      alert(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function removeActivity() {
    if (!confirm(`Видалити розвагу «${act.nameUk}»? Цю дію не можна буде скасувати.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/activities/${act.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      router.refresh();
    } catch (e: any) {
      alert(e?.message || "Помилка");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-card bg-[#161616] p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-2xl">{act.icon}</span>
        <span className="text-[16px] font-extrabold">{names.uk}</span>
        <span className="rounded-full bg-[#0e0e0e] px-2.5 py-1 text-[11px] text-[#888]">
          {act.perPerson ? "за людину" : "за компанію"}
        </span>
        {crmOnly && (
          <span className="rounded-full bg-[#b6791b]/20 px-2.5 py-1 text-[11px] font-bold text-[#e0a03a]">
            лише CRM
          </span>
        )}
        <label
          className="ml-auto flex cursor-pointer items-center gap-2 text-[13px]"
          title="Розвага є в CRM, але на сайті бронювання її не показуємо — менеджер домовляється по телефону"
        >
          <input type="checkbox" checked={crmOnly} onChange={(e) => setCrmOnly(e.target.checked)} />
          <span className={crmOnly ? "text-[#e0a03a]" : "text-[#888]"}>Тільки CRM</span>
        </label>
        <label className="flex cursor-pointer items-center gap-2 text-[13px]">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span className={active ? "text-[#3cba54]" : "text-[#888]"}>
            {active ? "Доступна" : "Прихована"}
          </span>
        </label>
        {savedFlash && <span className="text-[12px] text-[#56EF02]">{savedFlash}</span>}
      </div>

      {/* photo */}
      <div className="mb-4">
        <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">Фото на сайті</div>
        <div className="flex flex-wrap items-center gap-4">
          {previewBroken ? (
            <div className="flex h-[72px] w-32 items-center justify-center rounded-xl border border-dashed border-[#333] bg-[#0e0e0e] text-[11px] text-[#666]">
              немає фото
            </div>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={previewSrc}
              src={previewSrc}
              alt={act.nameUk}
              className="h-[72px] w-32 rounded-xl border border-[#333] object-cover"
              onError={() => setPreviewBroken(true)}
            />
          )}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="rounded-full bg-[#0e0e0e] px-3.5 py-1.5 text-[12px] font-semibold text-white ring-1 ring-[#333] transition hover:ring-[#56EF02]"
              >
                {photoUrl ? "Замінити фото" : "Завантажити фото"}
              </button>
              {photoUrl && (
                <button
                  onClick={removePhoto}
                  disabled={busy}
                  className="rounded-full bg-[#0e0e0e] px-3.5 py-1.5 text-[12px] font-semibold text-[#ff6b6b] ring-1 ring-[#333] transition hover:ring-[#ff6b6b]"
                >
                  Видалити
                </button>
              )}
            </div>
            <span className="text-[11px] text-[#666]">
              {photoUrl
                ? "Завантажено через CRM"
                : previewBroken
                  ? "Фото ще не додано — завантажте JPG, PNG або WebP (до 5 МБ)"
                  : `Стандартне фото з сайту (activities/${act.key}.jpg)`}
            </span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadPhoto(f);
            }}
          />
        </div>
      </div>

      {/* names */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {(["uk", "ru", "en"] as const).map((lng) => (
          <div key={lng}>
            <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Назва {lng}</div>
            <input
              value={names[lng]}
              onChange={(e) => setNames((n) => ({ ...n, [lng]: e.target.value }))}
              className="w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white"
            />
          </div>
        ))}
      </div>

      {/* locations + rooms count */}
      <div className="mb-4">
        <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">
          Локації · кімнат/арен (груп паралельно)
        </div>
        <div className="flex flex-wrap gap-2">
          {locations.map((l) => {
            const on = l.id in locCaps;
            return (
              <span key={l.id} className="flex items-center gap-1">
                <button
                  onClick={() =>
                    setLocCaps((m) => {
                      const next = { ...m };
                      if (on) delete next[l.id];
                      else next[l.id] = 1;
                      return next;
                    })
                  }
                  className="rounded-full px-3.5 py-1.5 text-[12px] font-semibold"
                  style={{
                    background: on ? "#56EF02" : "#0e0e0e",
                    color: on ? "#111" : "#bbb",
                    border: `1px solid ${on ? "#56EF02" : "#333"}`,
                  }}
                >
                  {l.name}
                </button>
                {on && (
                  <input
                    type="number"
                    min={1}
                    value={locCaps[l.id]}
                    onChange={(e) =>
                      setLocCaps((m) => ({ ...m, [l.id]: Math.max(1, Number(e.target.value) || 1) }))
                    }
                    title="Кімнат/арен на цій локації"
                    className="w-14 rounded-lg border border-[#333] bg-[#0e0e0e] px-2 py-1 text-center text-[12px] text-white"
                  />
                )}
              </span>
            );
          })}
        </div>
      </div>

      {/* group / cleanup */}
      <div className="mb-4 grid grid-cols-3 gap-3">
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#777]">Мін. учасників</span>
            <button
              onClick={() => setGroup((g) => ({ ...g, min: "1" }))}
              className="rounded-lg bg-[#0e0e0e] px-2.5 py-1 text-[12px] font-bold text-[#56EF02] hover:bg-[#1c1c1c]"
              title="Без мінімуму"
            >
              min
            </button>
          </div>
          <input
            type="number"
            value={group.min}
            onChange={(e) => setGroup((g) => ({ ...g, min: e.target.value }))}
            onBlur={() => setGroup((g) => (g.min.trim() === "" ? { ...g, min: String(saved.min) } : g))}
            className="w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white"
          />
        </div>
        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase text-[#777]">Макс. учасників</span>
            <button
              onClick={() => setGroup((g) => ({ ...g, max: String(UNLIMITED) }))}
              className="rounded-lg bg-[#0e0e0e] px-2.5 py-1 text-[13px] font-bold text-[#56EF02] hover:bg-[#1c1c1c]"
              title="Без обмежень"
            >
              ∞ max
            </button>
          </div>
          <div className="relative">
            <input
              type="number"
              value={group.max}
              onChange={(e) => setGroup((g) => ({ ...g, max: e.target.value }))}
              onBlur={() => setGroup((g) => (g.max.trim() === "" ? { ...g, max: String(saved.max) } : g))}
              className="w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 pr-20 text-[14px] text-white"
            />
            {parseInt(group.max, 10) >= UNLIMITED && (
              <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[15px] font-extrabold text-[#56EF02]">
                ∞ max
              </span>
            )}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Доплата за понадліміт</div>
          <input
            type="number"
            value={group.extra}
            onChange={(e) => setGroup((g) => ({ ...g, extra: e.target.value }))}
            onBlur={() =>
              setGroup((g) => (g.extra.trim() === "" ? { ...g, extra: String(saved.extra) } : g))
            }
            className="w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white"
            title="Грн за кожного учасника понад максимум. 0 = більшу групу не приймаємо"
          />
          <div className="mt-1 text-[11px] text-[#777]">
            {parseInt(group.extra, 10) > 0
              ? `грн за кожного понад ${group.max}`
              : "0 = більшу групу не приймаємо"}
          </div>
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Перегрузка, хв</div>
          <input
            type="number"
            value={group.cleanup}
            onChange={(e) => setGroup((g) => ({ ...g, cleanup: e.target.value }))}
            onBlur={() =>
              setGroup((g) => (g.cleanup.trim() === "" ? { ...g, cleanup: String(saved.cleanup) } : g))
            }
            className="w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white"
          />
        </div>
        {act.durationOptions.length > 0 && (
          <div>
            <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">
              Короткі сеанси, хв (лише CRM)
            </div>
            <input
              type="text"
              value={crmDurStr}
              placeholder="10, 20"
              onChange={(e) => {
                setCrmDurStr(e.target.value);
                setCrmDurations(
                  Array.from(
                    new Set(
                      e.target.value
                        .split(/[,\s/]+/)
                        .map((x) => parseInt(x, 10))
                        .filter((n) => Number.isFinite(n) && n >= 5 && n <= 600)
                    )
                  ).sort((a, b) => a - b)
                );
              }}
              className="w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white"
              title="Тривалості, доступні лише менеджеру в CRM. На сайті їх не видно."
            />
            <div className="mt-1 text-[11px] text-[#777]">
              на сайті не показуються; ціну на кожну задайте нижче
            </div>
          </div>
        )}
      </div>

      {/* prices */}
      <div className="overflow-x-auto thin-scroll">
        <table className="w-full min-w-[560px] border-collapse text-[13px]">
          <thead>
            <tr className="text-left text-[11px] uppercase text-[#777]">
              <th className="pb-2 pr-4 font-semibold">Локація</th>
              <th className="pb-2 pr-4 font-semibold">Тривалість</th>
              <th className="pb-2 pr-4 font-semibold">Будній, грн</th>
              <th className="pb-2 pr-4 font-semibold">Вихідний, грн</th>
              <th className="pb-2 font-semibold"></th>
            </tr>
          </thead>
          <tbody>
            {prices.map((p, idx) => (
              <tr key={p.id} className="border-t border-[#242424]">
                <td className="py-2 pr-4 text-[#ccc]">
                  {p.locationName}
                  {p.locationId && (
                    <span className="ml-1.5 rounded-full bg-[#56EF02]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#56EF02]">
                      окрема
                    </span>
                  )}
                </td>
                <td className="py-2 pr-4 text-[#aaa]">{p.durationMin ? `${p.durationMin} хв` : "—"}</td>
                <td className="py-2 pr-4">
                  <input
                    type="number"
                    value={p.wdStr}
                    onChange={(e) =>
                      setPrices((ps) => ps.map((x, i) => (i === idx ? { ...x, wdStr: e.target.value } : x)))
                    }
                    onBlur={() =>
                      setPrices((ps) =>
                        ps.map((x, i) =>
                          i === idx && x.wdStr.trim() === "" ? { ...x, wdStr: String(x.priceWeekday) } : x
                        )
                      )
                    }
                    className="w-24 rounded-lg border border-[#333] bg-[#0e0e0e] px-2 py-1.5 text-right text-white"
                  />
                </td>
                <td className="py-2 pr-4">
                  <input
                    type="number"
                    value={p.weStr}
                    onChange={(e) =>
                      setPrices((ps) => ps.map((x, i) => (i === idx ? { ...x, weStr: e.target.value } : x)))
                    }
                    onBlur={() =>
                      setPrices((ps) =>
                        ps.map((x, i) =>
                          i === idx && x.weStr.trim() === "" ? { ...x, weStr: String(x.priceWeekend) } : x
                        )
                      )
                    }
                    className="w-24 rounded-lg border border-[#333] bg-[#0e0e0e] px-2 py-1.5 text-right text-white"
                  />
                </td>
                <td className="py-2">
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => savePrice(idx)}
                      disabled={busy}
                      className="rounded-full bg-[#0e0e0e] px-3 py-1.5 text-[12px] font-bold text-[#56EF02]"
                    >
                      Зберегти
                    </button>
                    {p.locationId && (
                      <button
                        onClick={() => removePrice(p.id, p.locationName)}
                        disabled={busy}
                        className="h-7 w-7 rounded-full bg-[#2a2a2a] text-[#ff7a7a]"
                        title="Прибрати окрему ціну — діятиме базова"
                      >
                        ✕
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Окрема ціна для локації */}
      <div className="mt-3">
        {!addingPrice ? (
          <button
            onClick={() => setAddingPrice(true)}
            className="rounded-full bg-[#0e0e0e] px-3 py-1.5 text-[12px] font-bold text-[#56EF02] ring-1 ring-[#333]"
          >
            + Додати ціну
          </button>
        ) : (
          <div className="rounded-xl bg-[#0e0e0e] p-3">
            <div className="mb-2 text-[11px] text-[#777]">
              «Усі локації» = базова ціна. Рядок з конкретною локацією перекриває базову саме для
              неї, решта працюють за базовою.
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={newPrice.locationId}
                onChange={(e) => setNewPrice((v) => ({ ...v, locationId: e.target.value }))}
                className="rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-[13px] text-white"
              >
                {baseFree ? (
                  <option value="">усі локації (базова)</option>
                ) : (
                  <option value="" disabled>
                    — оберіть локацію —
                  </option>
                )}
                {priceLocOptions.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
              {durationChoices.length > 0 && (
                <select
                  value={newPrice.durationMin}
                  onChange={(e) => setNewPrice((v) => ({ ...v, durationMin: e.target.value }))}
                  className="rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-[13px] text-white"
                >
                  <option value="">тривалість: будь-яка</option>
                  {durationChoices.map((d) => (
                    <option key={d} value={d}>
                      {d} хв
                    </option>
                  ))}
                </select>
              )}
              <input
                type="number"
                value={newPrice.wd}
                onChange={(e) => setNewPrice((v) => ({ ...v, wd: e.target.value }))}
                placeholder="будній"
                className="w-28 rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-right text-[13px] text-white"
              />
              <input
                type="number"
                value={newPrice.we}
                onChange={(e) => setNewPrice((v) => ({ ...v, we: e.target.value }))}
                placeholder="вихідний"
                className="w-28 rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-right text-[13px] text-white"
              />
              <button
                onClick={addPrice}
                disabled={busy}
                className="rounded-full bg-[#56EF02] px-4 py-1.5 text-[13px] font-bold text-[#1A1A1A]"
              >
                Додати
              </button>
              <button
                onClick={() => setAddingPrice(false)}
                className="rounded-full border border-[#333] px-3 py-1.5 text-[12px] text-[#bbb]"
              >
                Скасувати
              </button>
            </div>
            {durationChoices.length > 0 && (
              <div className="mt-2 text-[11px] text-[#777]">
                У цієї розваги тарифи по тривалості ({durationChoices.join(" / ")} хв) — потрібен
                окремий рядок на кожну.
                {(() => {
                  const missing = durationChoices.filter(
                    (d) => !prices.some((p) => p.durationMin === d)
                  );
                  return missing.length ? (
                    <span className="text-[#f5a623]">
                      {" "}
                      Ціни немає для: {missing.join(" / ")} хв — поки рахується за найближчим
                      тарифом 30 хв.
                    </span>
                  ) : null;
                })()}
              </div>
            )}
          </div>
        )}
      </div>

      <VariantsBlock act={act} locations={locations} />

      <div className="mt-4 flex items-center justify-between">
        <button
          onClick={removeActivity}
          disabled={busy}
          className="rounded-full border border-[#5a2222] px-4 py-2.5 text-[13px] font-bold text-[#ff7a7a] hover:bg-[#2a1414]"
        >
          Видалити
        </button>
        <button
          onClick={saveActivity}
          disabled={busy}
          className="rounded-full bg-[#56EF02] px-5 py-2.5 text-[13px] font-bold text-[#1A1A1A]"
        >
          Зберегти розвагу
        </button>
      </div>
    </div>
  );
}

/* ---------------- сценарії розваги (квести) ---------------- */

// Один список на розвагу: назва + локації, де цей сценарій доступний. Вибір
// сценарію в броні не змінює ні ціну, ні зайнятість — квест-кімната одна.
function VariantsBlock({ act, locations }: { act: Act; locations: Loc[] }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [newName, setNewName] = useState("");
  const [adding, setAdding] = useState(false);

  async function call(url: string, method: string, body?: unknown) {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Помилка");
      router.refresh();
      return true;
    } catch (e: any) {
      setErr(e?.message || "Помилка");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function addVariant() {
    if (!newName.trim()) return;
    const ok = await call("/api/crm/variants", "POST", {
      activityId: act.id,
      nameUk: newName.trim(),
      // за замовчуванням сценарій доступний там, де є сама розвага
      locationIds: act.locations.map((l) => l.locationId),
    });
    if (ok) {
      setNewName("");
      setAdding(false);
    }
  }

  function toggleLoc(v: VariantRow, locationId: string) {
    const next = v.locationIds.includes(locationId)
      ? v.locationIds.filter((x) => x !== locationId)
      : [...v.locationIds, locationId];
    call(`/api/crm/variants/${v.id}`, "PATCH", { locationIds: next });
  }

  return (
    <div className="mt-5 border-t border-[#2a2a2a] pt-4">
      <div className="mb-2 flex items-center justify-between">
        <div className="text-[12px] font-bold tracking-wide text-[#888]">
          СЦЕНАРІЇ {act.variants.length > 0 && `(${act.variants.length})`}
        </div>
        <button
          onClick={() => setAdding((v) => !v)}
          className="rounded-full bg-[#0e0e0e] px-3 py-1.5 text-[12px] font-bold text-[#56EF02] ring-1 ring-[#333]"
        >
          {adding ? "Скасувати" : "+ Сценарій"}
        </button>
      </div>
      <p className="mb-3 text-[11px] text-[#777]">
        Наприклад, різні квести в одній кімнаті. Клієнт обирає сценарій при бронюванні; на ціну й
        зайнятість це не впливає.
      </p>

      {adding && (
        <div className="mb-3 flex flex-wrap gap-2">
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && addVariant()}
            placeholder="Назва сценарію, напр. «Гаррі Поттер»"
            className="min-w-[240px] flex-1 rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[13px] text-white"
          />
          <button
            onClick={addVariant}
            disabled={busy}
            className="rounded-full bg-[#56EF02] px-4 py-2 text-[13px] font-bold text-[#1A1A1A]"
          >
            Додати
          </button>
        </div>
      )}

      {act.variants.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[#333] px-3 py-3 text-center text-[12px] text-[#777]">
          Сценаріїв немає — розвага бронюється як є
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {act.variants.map((v) => (
            <div key={v.id} className="rounded-xl bg-[#0e0e0e] px-3 py-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  defaultValue={v.nameUk}
                  onBlur={(e) => {
                    const name = e.target.value.trim();
                    if (name && name !== v.nameUk) {
                      call(`/api/crm/variants/${v.id}`, "PATCH", { nameUk: name });
                    }
                  }}
                  className="min-w-[180px] flex-1 rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-[13px] text-white"
                />
                <label className="flex items-center gap-1.5 text-[12px] text-[#bbb]">
                  <input
                    type="checkbox"
                    checked={v.active}
                    onChange={(e) =>
                      call(`/api/crm/variants/${v.id}`, "PATCH", { active: e.target.checked })
                    }
                  />
                  показувати
                </label>
                <button
                  onClick={() => {
                    if (confirm(`Видалити сценарій «${v.nameUk}»?`)) {
                      call(`/api/crm/variants/${v.id}`, "DELETE");
                    }
                  }}
                  className="h-7 w-7 rounded-full bg-[#2a2a2a] text-[#ff7a7a]"
                  title="Видалити сценарій"
                >
                  ✕
                </button>
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {locations.map((l) => {
                  const on = v.locationIds.includes(l.id);
                  return (
                    <button
                      key={l.id}
                      onClick={() => toggleLoc(v, l.id)}
                      disabled={busy}
                      className="rounded-full px-2.5 py-1 text-[11px] font-semibold"
                      style={{
                        background: on ? "#56EF02" : "#161616",
                        color: on ? "#111" : "#888",
                        border: `1px solid ${on ? "#56EF02" : "#333"}`,
                      }}
                    >
                      {l.name}
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
      {err && <div className="mt-2 text-[12px] text-[#ff8a5c]">{err}</div>}
    </div>
  );
}

/* ---------------- addon card («Додайте до свята») ---------------- */

function AddonCard({ addon }: { addon: AddonRow }) {
  const router = useRouter();
  const [active, setActive] = useState(addon.active);
  const [names, setNames] = useState({ uk: addon.nameUk, ru: addon.nameRu, en: addon.nameEn });
  // Ціни як рядки, щоб можна було повністю стерти під час вводу
  const [priceStr, setPriceStr] = useState(String(addon.price));
  const [savedPrice, setSavedPrice] = useState(addon.price);
  const [tierStrs, setTierStrs] = useState<Record<string, string>>(
    Object.fromEntries(Object.entries(addon.tiers ?? {}).map(([q, p]) => [q, String(p)]))
  );
  const [savedTiers, setSavedTiers] = useState<Record<string, number>>(addon.tiers ?? {});
  const [photoUrl, setPhotoUrl] = useState(addon.photoUrl);
  const [savedFlash, setSavedFlash] = useState("");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const hasTiers = addon.tiers !== null;

  function flash(msg: string) {
    setSavedFlash(msg);
    setTimeout(() => setSavedFlash(""), 1800);
  }

  const parseOr = (s: string, fallback: number) => {
    const n = parseInt(s, 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
  };

  async function save() {
    const price = parseOr(priceStr, savedPrice);
    const tiers = hasTiers
      ? Object.fromEntries(
          Object.entries(tierStrs).map(([q, s]) => [q, parseOr(s, savedTiers[q] ?? 0)])
        )
      : undefined;
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/addons/${addon.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          active,
          nameUk: names.uk,
          nameRu: names.ru,
          nameEn: names.en,
          price,
          ...(tiers ? { tiers } : {}),
        }),
      });
      if (!res.ok) throw new Error();
      setSavedPrice(price);
      setPriceStr(String(price));
      if (tiers) {
        setSavedTiers(tiers);
        setTierStrs(Object.fromEntries(Object.entries(tiers).map(([q, p]) => [q, String(p)])));
      }
      flash("Збережено ✓");
    } catch {
      flash("Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function uploadPhoto(file: File) {
    setBusy(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/crm/addons/${addon.id}/photo`, { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      setPhotoUrl(data.photoUrl);
      flash("Фото збережено ✓");
    } catch (e: any) {
      alert(e?.message || "Помилка завантаження");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function removeAddon() {
    if (!confirm(`Видалити послугу «${addon.nameUk}»? Цю дію не можна буде скасувати.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/addons/${addon.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      router.refresh();
    } catch (e: any) {
      alert(e?.message || "Помилка");
      setBusy(false);
    }
  }

  async function removePhoto() {
    if (!confirm(`Видалити фото «${addon.nameUk}»? Плитка на сайті повернеться в ряд без фото.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/addons/${addon.id}/photo`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      setPhotoUrl("");
      flash("Фото видалено ✓");
    } catch (e: any) {
      alert(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  const inputCls =
    "w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white";

  return (
    <div className="rounded-card bg-[#161616] p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-[16px] font-extrabold">{names.uk}</span>
        {addon.subUk && (
          <span className="rounded-full bg-[#0e0e0e] px-2.5 py-1 text-[11px] text-[#888]">
            {addon.subUk}
          </span>
        )}
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-[13px]">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span className={active ? "text-[#3cba54]" : "text-[#888]"}>
            {active ? "Доступна" : "Прихована"}
          </span>
        </label>
        {savedFlash && <span className="text-[12px] text-[#56EF02]">{savedFlash}</span>}
      </div>

      {/* photo */}
      <div className="mb-4">
        <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">Фото на сайті</div>
        <div className="flex flex-wrap items-center gap-4">
          {photoUrl || addon.filePhoto ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={photoUrl || addon.filePhoto}
              src={photoUrl || addon.filePhoto}
              alt={addon.nameUk}
              className="h-[72px] w-32 rounded-xl border border-[#333] object-cover"
            />
          ) : (
            <div className="flex h-[72px] w-32 items-center justify-center rounded-xl border border-dashed border-[#333] bg-[#0e0e0e] text-[11px] text-[#666]">
              немає фото
            </div>
          )}
          <div className="flex flex-col gap-1.5">
            <div className="flex flex-wrap gap-2">
              <button
                onClick={() => fileRef.current?.click()}
                disabled={busy}
                className="rounded-full bg-[#0e0e0e] px-3.5 py-1.5 text-[12px] font-semibold text-white ring-1 ring-[#333] transition hover:ring-[#56EF02]"
              >
                {photoUrl ? "Замінити фото" : "Завантажити фото"}
              </button>
              {photoUrl && (
                <button
                  onClick={removePhoto}
                  disabled={busy}
                  className="rounded-full bg-[#0e0e0e] px-3.5 py-1.5 text-[12px] font-semibold text-[#ff6b6b] ring-1 ring-[#333] transition hover:ring-[#ff6b6b]"
                >
                  Видалити
                </button>
              )}
            </div>
            <span className="text-[11px] text-[#666]">
              {photoUrl
                ? "Завантажено через CRM — плитка у першому ряду (з фото)"
                : addon.filePhoto
                  ? `Стандартний файл із сайту (${addon.filePhoto.slice(1)}) — плитка у першому ряду`
                  : `Без фото плитка у другому ряду. Завантажте JPG/PNG/WebP до 5 МБ або покладіть файл public/addons/${addon.key}.jpg`}
            </span>
          </div>
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) uploadPhoto(f);
            }}
          />
        </div>
      </div>

      {/* names */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {(["uk", "ru", "en"] as const).map((lng) => (
          <div key={lng}>
            <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Назва {lng}</div>
            <input
              value={names[lng]}
              onChange={(e) => setNames((n) => ({ ...n, [lng]: e.target.value }))}
              className={inputCls}
            />
          </div>
        ))}
      </div>

      {/* price / tiers */}
      {hasTiers ? (
        <div className="mb-4">
          <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">
            Тарифи за кількість годин, грн
          </div>
          <div className="flex flex-wrap gap-3">
            {Object.keys(savedTiers)
              .sort((a, b) => Number(a) - Number(b))
              .map((q) => (
                <label key={q} className="flex items-center gap-2 text-[13px]">
                  <span className="text-[#888]">{q} год</span>
                  <input
                    value={tierStrs[q] ?? ""}
                    onChange={(e) => setTierStrs((t) => ({ ...t, [q]: e.target.value }))}
                    onBlur={() =>
                      setTierStrs((t) => ({
                        ...t,
                        [q]: String(parseOr(t[q] ?? "", savedTiers[q] ?? 0)),
                      }))
                    }
                    inputMode="numeric"
                    className={`${inputCls} w-24 text-right`}
                  />
                </label>
              ))}
          </div>
        </div>
      ) : (
        <div className="mb-4 max-w-[240px]">
          <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">
            Ціна, грн (0 = «ціна уточнюється»)
          </div>
          <input
            value={priceStr}
            onChange={(e) => setPriceStr(e.target.value)}
            onBlur={() => setPriceStr(String(parseOr(priceStr, savedPrice)))}
            inputMode="numeric"
            className={`${inputCls} text-right`}
          />
        </div>
      )}

      <div className="flex items-center justify-between">
        <button
          onClick={removeAddon}
          disabled={busy}
          className="rounded-full border border-[#5b2222] px-4 py-2 text-[13px] font-bold text-[#ff6b6b] transition hover:bg-[#2a1212] disabled:opacity-60"
        >
          Видалити
        </button>
        <button
          onClick={save}
          disabled={busy}
          className="rounded-full bg-[#56EF02] px-5 py-2.5 text-[13px] font-bold text-[#1A1A1A] disabled:opacity-60"
        >
          Зберегти
        </button>
      </div>
    </div>
  );
}

/* ---------------- packages (комплекси) ---------------- */

function CreatePackageForm({ locations, onDone }: { locations: Loc[]; onDone: () => void }) {
  const router = useRouter();
  const [nameUk, setNameUk] = useState("");
  const [nameRu, setNameRu] = useState("");
  const [nameEn, setNameEn] = useState("");
  const [locationIds, setLocationIds] = useState<string[]>(locations[0] ? [locations[0].id] : []);
  const [wd, setWd] = useState("");
  const [we, setWe] = useState("");
  const [maxPeople, setMaxPeople] = useState("10");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const inputCls = "w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white";

  async function create() {
    setError("");
    if (!nameUk.trim()) return setError("Вкажіть назву (укр)");
    if (!locationIds.length) return setError("Оберіть хоча б одну локацію");
    const w1 = parseInt(wd, 10);
    const w2 = parseInt(we, 10);
    if (!Number.isFinite(w1) || !Number.isFinite(w2)) return setError("Вкажіть ціни (будні та вихідні)");
    setBusy(true);
    try {
      const res = await fetch("/api/crm/packages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nameUk,
          nameRu,
          nameEn,
          locationIds,
          maxPeople: Math.max(1, parseInt(maxPeople, 10) || 10),
          fixedPriceWeekday: w1,
          fixedPriceWeekend: w2,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      onDone();
      router.refresh();
    } catch (e: any) {
      setError(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-4 rounded-xl border border-[#2a2a2a] bg-[#0e0e0e] p-4">
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        <input placeholder="Назва (укр) *" value={nameUk} onChange={(e) => setNameUk(e.target.value)} className={inputCls} />
        <input placeholder="Назва (рос)" value={nameRu} onChange={(e) => setNameRu(e.target.value)} className={inputCls} />
        <input placeholder="Назва (англ)" value={nameEn} onChange={(e) => setNameEn(e.target.value)} className={inputCls} />
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {locations.map((l) => {
          const on = locationIds.includes(l.id);
          return (
            <button
              key={l.id}
              onClick={() =>
                setLocationIds((ids) => (on ? ids.filter((x) => x !== l.id) : [...ids, l.id]))
              }
              className="rounded-full px-3.5 py-1.5 text-[12px] font-semibold"
              style={{
                background: on ? "#56EF02" : "#161616",
                color: on ? "#111" : "#bbb",
                border: `1px solid ${on ? "#56EF02" : "#333"}`,
              }}
            >
              {l.name}
            </button>
          );
        })}
      </div>
      <div className="mt-3 grid grid-cols-3 gap-3">
        <input placeholder="Ціна будні, грн *" value={wd} onChange={(e) => setWd(e.target.value)} inputMode="numeric" className={inputCls} />
        <input placeholder="Ціна вихідні, грн *" value={we} onChange={(e) => setWe(e.target.value)} inputMode="numeric" className={inputCls} />
        <input placeholder="Включено учасників" value={maxPeople} onChange={(e) => setMaxPeople(e.target.value)} inputMode="numeric" className={inputCls} />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button
          onClick={create}
          disabled={busy}
          className="rounded-full bg-[#56EF02] px-5 py-2.5 text-[13px] font-bold text-[#1A1A1A] disabled:opacity-60"
        >
          Створити комплекс
        </button>
        <span className="text-[12px] text-[#888]">Склад розваг і перелік пунктів додаються в картці після створення.</span>
        {error && <span className="text-[12px] text-[#ff6b6b]">{error}</span>}
      </div>
    </div>
  );
}

function PackageCard({
  pkg,
  locations,
  activityOptions,
}: {
  pkg: PkgRow;
  locations: Loc[];
  activityOptions: ActivityOption[];
}) {
  const router = useRouter();
  const [active, setActive] = useState(pkg.active);
  const [names, setNames] = useState({ uk: pkg.nameUk, ru: pkg.nameRu, en: pkg.nameEn });
  const [locationIds, setLocationIds] = useState<string[]>(pkg.locationIds);
  const [wdStr, setWdStr] = useState(String(pkg.fixedPriceWeekday));
  const [weStr, setWeStr] = useState(String(pkg.fixedPriceWeekend));
  const [maxStr, setMaxStr] = useState(String(pkg.maxPeople));
  const [feeStr, setFeeStr] = useState(String(pkg.extraPersonFee));
  const [perks, setPerks] = useState({ uk: pkg.perksUk, ru: pkg.perksRu, en: pkg.perksEn });
  const [items, setItems] = useState<PkgItem[]>(pkg.items);
  const [savedFlash, setSavedFlash] = useState("");
  const [busy, setBusy] = useState(false);

  const inputCls = "w-full rounded-lg border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[14px] text-white";

  function flash(msg: string) {
    setSavedFlash(msg);
    setTimeout(() => setSavedFlash(""), 1800);
  }

  // розвага має бути доступна на КОЖНІЙ з обраних локацій комплексу
  const availableEverywhere = (a: ActivityOption) =>
    locationIds.every((locId) => a.locationIds.includes(locId));
  const locActs = activityOptions.filter(availableEverywhere);
  const actById = (id: string) => activityOptions.find((a) => a.id === id);
  const staleItems = items.filter((it) => {
    const a = actById(it.activityId);
    return !a || !availableEverywhere(a);
  });

  function move(i: number, dir: number) {
    setItems((arr) => {
      const j = i + dir;
      if (j < 0 || j >= arr.length) return arr;
      const next = [...arr];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
  }

  async function save() {
    if (!locationIds.length) {
      alert("Оберіть хоча б одну локацію");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/packages/${pkg.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          active,
          nameUk: names.uk,
          nameRu: names.ru,
          nameEn: names.en,
          locationIds,
          maxPeople: Math.max(1, parseInt(maxStr, 10) || pkg.maxPeople),
          extraPersonFee: Math.max(0, parseInt(feeStr, 10) || 0),
          fixedPriceWeekday: Math.max(0, parseInt(wdStr, 10) || 0),
          fixedPriceWeekend: Math.max(0, parseInt(weStr, 10) || 0),
          perksUk: perks.uk,
          perksRu: perks.ru,
          perksEn: perks.en,
          items: items.map((it) => ({
            activityId: it.activityId,
            durationMin: it.durationMin,
            parallel: it.parallel,
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      flash("Збережено ✓");
      router.refresh();
    } catch (e: any) {
      alert(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function removePkg() {
    if (!confirm(`Видалити комплекс «${pkg.nameUk}»? Цю дію не можна буде скасувати.`)) return;
    setBusy(true);
    try {
      const res = await fetch(`/api/crm/packages/${pkg.id}`, { method: "DELETE" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      router.refresh();
    } catch (e: any) {
      alert(e?.message || "Помилка");
      setBusy(false);
    }
  }

  return (
    <div className="rounded-card bg-[#161616] p-6">
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <span className="text-2xl">{pkg.icon}</span>
        <span className="text-[16px] font-extrabold">{names.uk}</span>
        <span className="rounded-full bg-[#0e0e0e] px-2.5 py-1 text-[11px] text-[#888]">
          {locationIds
            .map((id) => locations.find((l) => l.id === id)?.name)
            .filter(Boolean)
            .join(" · ") || "—"}
        </span>
        <label className="ml-auto flex cursor-pointer items-center gap-2 text-[13px]">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          <span className={active ? "text-[#3cba54]" : "text-[#888]"}>
            {active ? "Доступний" : "Прихований"}
          </span>
        </label>
        {savedFlash && <span className="text-[12px] text-[#56EF02]">{savedFlash}</span>}
      </div>

      {/* names */}
      <div className="mb-4 grid grid-cols-1 gap-3 md:grid-cols-3">
        {(["uk", "ru", "en"] as const).map((lng) => (
          <div key={lng}>
            <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Назва {lng}</div>
            <input
              value={names[lng]}
              onChange={(e) => setNames((n) => ({ ...n, [lng]: e.target.value }))}
              className={inputCls}
            />
          </div>
        ))}
      </div>

      {/* locations (multi) */}
      <div className="mb-4">
        <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">Локації</div>
        <div className="flex flex-wrap gap-2">
          {locations.map((l) => {
            const on = locationIds.includes(l.id);
            return (
              <button
                key={l.id}
                onClick={() =>
                  setLocationIds((ids) => (on ? ids.filter((x) => x !== l.id) : [...ids, l.id]))
                }
                className="rounded-full px-3.5 py-1.5 text-[12px] font-semibold"
                style={{
                  background: on ? "#56EF02" : "#0e0e0e",
                  color: on ? "#111" : "#bbb",
                  border: `1px solid ${on ? "#56EF02" : "#333"}`,
                }}
              >
                {l.name}
              </button>
            );
          })}
        </div>
      </div>

      {/* prices + people */}
      <div className="mb-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Будні, грн</div>
          <input value={wdStr} onChange={(e) => setWdStr(e.target.value)} inputMode="numeric" className={`${inputCls} text-right`} />
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Вихідні, грн</div>
          <input value={weStr} onChange={(e) => setWeStr(e.target.value)} inputMode="numeric" className={`${inputCls} text-right`} />
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Включено учасників</div>
          <input value={maxStr} onChange={(e) => setMaxStr(e.target.value)} inputMode="numeric" className={`${inputCls} text-right`} />
        </div>
        <div>
          <div className="mb-1 text-[11px] font-bold uppercase text-[#777]">Доплата/дод. учасник</div>
          <input
            value={feeStr}
            onChange={(e) => setFeeStr(e.target.value)}
            inputMode="numeric"
            className={`${inputCls} text-right`}
            title="0 = 10% від ціни комплексу"
          />
          <div className="mt-0.5 text-[10px] text-[#666]">0 = 10% від ціни</div>
        </div>
      </div>

      {/* items */}
      <div className="mb-4">
        <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">
          Склад (порядок = послідовність свята; «паралельно» = на весь час, як банкетна)
        </div>
        <div className="mb-2 flex flex-wrap gap-2">
          {locActs.map((a) => (
            <button
              key={a.id}
              onClick={() =>
                setItems((arr) => [...arr, { activityId: a.id, durationMin: a.durationMin || 60, parallel: false }])
              }
              className="rounded-full border border-[#333] bg-[#0e0e0e] px-3 py-1.5 text-[12px] font-semibold text-[#bbb] transition hover:border-[#56EF02] hover:text-white"
            >
              {a.icon} {a.name} +
            </button>
          ))}
        </div>
        <div className="flex flex-col gap-2">
          {items.map((it, i) => {
            const a = actById(it.activityId);
            const missing = !a || !availableEverywhere(a);
            return (
              <div key={`${it.activityId}-${i}`} className="flex flex-wrap items-center gap-2 rounded-xl bg-[#0e0e0e] px-3 py-2">
                <span className="w-6 text-center text-[12px] font-bold text-[#666]">{i + 1}.</span>
                <span className={`flex-1 text-[13px] font-semibold ${missing ? "text-[#ff8a5c]" : ""}`}>
                  {a ? `${a.icon} ${a.name}` : "?"}
                  {missing && " — немає на одній з обраних локацій"}
                </span>
                <label className="flex items-center gap-1 text-[12px] text-[#999]">
                  <input
                    type="number"
                    value={it.durationMin}
                    min={15}
                    step={15}
                    onChange={(e) =>
                      setItems((arr) =>
                        arr.map((x, idx) => (idx === i ? { ...x, durationMin: Math.max(15, Number(e.target.value) || 60) } : x))
                      )
                    }
                    className="w-16 rounded-lg border border-[#333] bg-[#161616] px-2 py-1 text-right text-[12px] text-white"
                  />
                  хв
                </label>
                <label className="flex cursor-pointer items-center gap-1.5 text-[12px] text-[#999]">
                  <input
                    type="checkbox"
                    checked={it.parallel}
                    onChange={(e) =>
                      setItems((arr) => arr.map((x, idx) => (idx === i ? { ...x, parallel: e.target.checked } : x)))
                    }
                  />
                  паралельно
                </label>
                <button onClick={() => move(i, -1)} disabled={i === 0} className="h-7 w-7 rounded-full bg-[#1f1f1f] text-[#bbb] disabled:opacity-30">
                  ↑
                </button>
                <button onClick={() => move(i, 1)} disabled={i === items.length - 1} className="h-7 w-7 rounded-full bg-[#1f1f1f] text-[#bbb] disabled:opacity-30">
                  ↓
                </button>
                <button
                  onClick={() => setItems((arr) => arr.filter((_, idx) => idx !== i))}
                  className="h-7 w-7 rounded-full bg-[#2a2a2a] text-[#bbb]"
                >
                  ✕
                </button>
              </div>
            );
          })}
          {items.length === 0 && (
            <div className="rounded-xl border border-dashed border-[#333] px-3 py-3 text-center text-[12px] text-[#777]">
              Додайте розваги кнопками вище — у порядку проведення свята
            </div>
          )}
          {staleItems.length > 0 && (
            <div className="text-[11px] text-[#ff8a5c]">
              Помаранчеві позиції недоступні на якійсь з обраних локацій — приберіть їх або змініть
              локації.
            </div>
          )}
        </div>
      </div>

      {/* perks */}
      <div className="mb-4">
        <div className="mb-1.5 text-[11px] font-bold uppercase text-[#777]">
          Перелік пунктів на картці (по одному в рядку)
        </div>
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {(["uk", "ru", "en"] as const).map((lng) => (
            <textarea
              key={lng}
              value={perks[lng]}
              onChange={(e) => setPerks((p) => ({ ...p, [lng]: e.target.value }))}
              rows={5}
              placeholder={lng === "uk" ? "60 хвилин – Лазертаг\nВедучий програми\n…" : lng.toUpperCase()}
              className="w-full rounded-xl border border-[#333] bg-[#0e0e0e] px-3 py-2 text-[13px] leading-relaxed text-white"
            />
          ))}
        </div>
      </div>

      <div className="flex items-center justify-between">
        <button
          onClick={removePkg}
          disabled={busy}
          className="rounded-full border border-[#5b2222] px-4 py-2 text-[13px] font-bold text-[#ff6b6b] transition hover:bg-[#2a1212] disabled:opacity-60"
        >
          Видалити
        </button>
        <button
          onClick={save}
          disabled={busy}
          className="rounded-full bg-[#56EF02] px-5 py-2.5 text-[13px] font-bold text-[#1A1A1A] disabled:opacity-60"
        >
          Зберегти комплекс
        </button>
      </div>
    </div>
  );
}

/* ---------------- святкові дні ----------------
   У ці дні діє вихідний (вищий) тариф. Перелік лежить у базі, бо закон його
   час від часу міняє — у 2023-му Різдво переїхало з 7 на 25 грудня. */

type HolidayRowDb = { id: string; date: string; name: string; active: boolean };

const MONTHS_GEN = [
  "січня", "лютого", "березня", "квітня", "травня", "червня",
  "липня", "серпня", "вересня", "жовтня", "листопада", "грудня",
];

// "01-07" → «7 січня (щороку)»; "2027-01-07" → «7 січня 2027»;
// "EASTER" → «рухоме свято».
function holidayLabel(date: string): string {
  if (date === "EASTER") return "Великдень — рухома дата";
  if (date === "TRINITY") return "49-й день після Великодня";
  const yearly = date.length === 5;
  const [m, d] = (yearly ? date : date.slice(5)).split("-").map(Number);
  const name = `${d} ${MONTHS_GEN[m - 1] ?? ""}`;
  return yearly ? `${name} (щороку)` : `${name} ${date.slice(0, 4)} (одноразово)`;
}

function HolidaysBlock() {
  const [rows, setRows] = useState<HolidayRowDb[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  // нове свято: день, місяць, рік (порожній = щороку) і назва
  const [add, setAdd] = useState({ day: "", month: "", year: "", name: "" });

  const load = async () => {
    try {
      const res = await fetch("/api/crm/holidays");
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Помилка");
      setRows(data.holidays);
    } catch (e: any) {
      setErr(e?.message || "Помилка");
    }
  };
  useEffect(() => {
    load();
  }, []);

  async function patch(id: string, body: Record<string, unknown>) {
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/crm/holidays/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Помилка");
      await load();
    } catch (e: any) {
      setErr(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function remove(row: HolidayRowDb) {
    if (!confirm(`Прибрати «${row.name}» з переліку свят?`)) return;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch(`/api/crm/holidays/${row.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Помилка");
      await load();
    } catch (e: any) {
      setErr(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  async function create() {
    const d = parseInt(add.day, 10);
    const m = parseInt(add.month, 10);
    if (!Number.isFinite(d) || !Number.isFinite(m) || !add.name.trim()) {
      setErr("Вкажіть день, місяць і назву");
      return;
    }
    const mm = String(m).padStart(2, "0");
    const dd = String(d).padStart(2, "0");
    const y = add.year.trim();
    const date = y ? `${y}-${mm}-${dd}` : `${mm}-${dd}`;
    setBusy(true);
    setErr("");
    try {
      const res = await fetch("/api/crm/holidays", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, name: add.name.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Помилка");
      setAdd({ day: "", month: "", year: "", name: "" });
      await load();
    } catch (e: any) {
      setErr(e?.message || "Помилка");
    } finally {
      setBusy(false);
    }
  }

  if (!rows) {
    return (
      <div className="rounded-card bg-[#161616] p-6 text-[13px] text-[#888]">
        {err || "Завантаження…"}
      </div>
    );
  }

  return (
    <div className="rounded-card bg-[#161616] p-6">
      <div className="overflow-x-auto thin-scroll">
        <table className="w-full min-w-[520px] border-collapse text-[13px]">
          <thead>
            <tr className="text-left text-[11px] uppercase text-[#777]">
              <th className="pb-2 pr-4 font-semibold">Дата</th>
              <th className="pb-2 pr-4 font-semibold">Назва</th>
              <th className="pb-2 pr-4 font-semibold">Тариф</th>
              <th className="pb-2 font-semibold"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((h) => (
              <tr key={h.id} className="border-t border-[#242424]">
                <td className="py-2 pr-4 text-[#ccc]">{holidayLabel(h.date)}</td>
                <td className="py-2 pr-4">
                  <input
                    defaultValue={h.name}
                    onBlur={(e) => {
                      const v = e.target.value.trim();
                      if (v && v !== h.name) patch(h.id, { name: v });
                    }}
                    className="w-full min-w-[160px] rounded-lg border border-[#333] bg-[#0e0e0e] px-2 py-1.5 text-white"
                  />
                </td>
                <td className="py-2 pr-4">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={h.active}
                      disabled={busy}
                      onChange={(e) => patch(h.id, { active: e.target.checked })}
                    />
                    <span className={h.active ? "text-[#56EF02]" : "text-[#777]"}>
                      {h.active ? "вихідний" : "звичайний"}
                    </span>
                  </label>
                </td>
                <td className="py-2">
                  <button
                    onClick={() => remove(h)}
                    disabled={busy}
                    className="h-7 w-7 rounded-full bg-[#2a2a2a] text-[#ff7a7a]"
                    title="Прибрати з переліку"
                  >
                    ✕
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="mt-4 rounded-xl bg-[#0e0e0e] p-3">
        <div className="mb-2 text-[11px] font-bold uppercase text-[#777]">Додати свято</div>
        <div className="flex flex-wrap items-center gap-2">
          <input
            value={add.day}
            onChange={(e) => setAdd((v) => ({ ...v, day: e.target.value.replace(/\D/g, "") }))}
            placeholder="день"
            className="w-20 rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-center text-[13px] text-white"
          />
          <input
            value={add.month}
            onChange={(e) => setAdd((v) => ({ ...v, month: e.target.value.replace(/\D/g, "") }))}
            placeholder="місяць"
            className="w-24 rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-center text-[13px] text-white"
          />
          <input
            value={add.year}
            onChange={(e) => setAdd((v) => ({ ...v, year: e.target.value.replace(/\D/g, "").slice(0, 4) }))}
            placeholder="рік (не обовʼязково)"
            className="w-44 rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-center text-[13px] text-white"
          />
          <input
            value={add.name}
            onChange={(e) => setAdd((v) => ({ ...v, name: e.target.value }))}
            placeholder="назва свята"
            className="min-w-[200px] flex-1 rounded-lg border border-[#333] bg-[#161616] px-2 py-1.5 text-[13px] text-white"
          />
          <button
            onClick={create}
            disabled={busy}
            className="rounded-full bg-[#56EF02] px-4 py-1.5 text-[13px] font-bold text-[#1A1A1A] disabled:opacity-60"
          >
            Додати
          </button>
        </div>
        <p className="mt-2 text-[11px] text-[#777]">
          Без року свято діятиме щороку. З роком — лише один раз: зручно для перенесених
          вихідних або власних днів клубу.
        </p>
      </div>

      {err && <div className="mt-3 text-[13px] text-[#ff8a5c]">{err}</div>}
      <p className="mt-3 text-[11px] text-[#777]">
        Галочка «вихідний» вимикає свято, не видаляючи його з переліку. Зміни діють для нових
        розрахунків; уже створені броні зберігають свою ціну.
      </p>
    </div>
  );
}
