import { getAdmin } from "@/lib/auth";
import {
  addDays,
  aggregateDaily,
  day,
  fetchVehicleDaily,
  https,
  loadVehicle,
  loadVehicleDetail,
  manilaDay,
  peso,
  type DailyRow,
  type DailySeries,
} from "@/lib/vehicleSource";
import { saConfigured } from "@/lib/superadminDb";
import { readVehicleSnapshot, syncVehicle } from "@/lib/superadminSync";
import { connectDB } from "@/lib/connect";
import adminModel from "@/models/adminSchema";
import { after, NextRequest, NextResponse } from "next/server";

const SOURCES = {
  appliance:
    https(process.env.APPLIANCE_API_URL) ??
    "https://appliance-store.nightmare52506.workers.dev/api/sales-summary",
  applianceInventory:
    https(process.env.APPLIANCE_INVENTORY_URL) ??
    "https://appliance-store.nightmare52506.workers.dev/api/inventory",
  musical: https(process.env.MUSICAL_API_URL),
};

const FRESH_MS = 60_000; // serve as-is
const STALE_MS = 30 * 60_000; // serve instantly, refresh in the background
let cache: { at: number; body: unknown } | null = null;
let inflight: Promise<unknown> | null = null;
const lastGood: Record<string, unknown> = {};

async function load(url?: string, token?: string, timeoutMs = 8000) {
  if (!url) return null;
  try {
    const res = await fetch(url, {
      cache: "no-store",
      headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

const APPLIANCE_ORG = "Appliances Division";
const DETAIL_KEYS = new Set(["orders", "customers", "activities", "inventory"]);

const summarize = (raw: any) =>
  raw
    ? Object.fromEntries(
        Object.entries(raw).filter(([k]) => !DETAIL_KEYS.has(k)),
      )
    : null;

// Every product at or below its reorder point (no date range: stock is a snapshot).
function applianceLowStock(inv: any) {
  if (!inv) return null;
  const products: any[] = Array.isArray(inv.products) ? inv.products : [];
  return products
    .filter((p) => Number(p.available) <= Number(p.reorderPoint))
    .map((p) => ({
      sku: String(p.model),
      item: String(p.name),
      organization: APPLIANCE_ORG,
      department: "Appliances",
      stock: Number(p.available),
      reorder: Number(p.reorderPoint),
      status: Number(p.available) <= 0 ? "Critical" : "Low stock",
    }));
}

function applianceDetail(rawIn: any, inv?: any) {
  const lowItems = applianceLowStock(inv);
  if (!rawIn && !lowItems) return null;
  const raw = rawIn ?? {};
  const list = (v: unknown): any[] => (Array.isArray(v) ? v : []);
  return {
    orders: list(raw.orders)
      .slice(0, 200)
      .map((o) => ({
        id: String(o.id),
        customer: String(o.customer ?? "—"),
        organization: APPLIANCE_ORG,
        date: day(o.date),
        amount: peso(Number(o.amount || 0)),
        status: String(o.status ?? "Pending"),
      })),
    inventory: lowItems ?? [],
    customers: list(raw.customers)
      .slice()
      .sort((a, b) =>
        String(b.lastOrderDate).localeCompare(String(a.lastOrderDate)),
      )
      .slice(0, 200)
      .map((c) => ({
        name: String(c.name ?? "—"),
        email: String(c.email ?? "—"),
        organization: APPLIANCE_ORG,
        orders: Number(c.orders || 0),
        lifetimeValue: peso(Number(c.lifetimeValue || 0)),
        status: day(c.lastOrderDate),
      })),
    activities: list(raw.activities)
      .slice(0, 100)
      .map((a) => ({
        action: String(a.action ?? ""),
        user: String(a.user ?? "System"),
        target: String(a.target ?? ""),
        time: day(a.date),
        type: "Sales",
      })),
    activeCustomers: Number(raw.activeCustomers || 0),
    lowStock: lowItems ? lowItems.length : Number(raw.lowStock || 0),
    marginPct: typeof raw.marginPct === "number" ? raw.marginPct : null,
  };
}

// Safety net: only trust daily rows when whole recent months add up to the division's monthly rows.
function reconciles(
  rows: DailyRow[],
  monthly: { month: string; grossSales: number }[] | undefined,
  from: string,
  to: string,
) {
  if (!monthly?.length) return false;
  const thisMonth = to.slice(0, 7);
  const checked = monthly
    .filter((m) => m.month < thisMonth && `${m.month}-01` >= from)
    .slice(-6);
  if (!checked.length) return false;
  return checked.every((m) => {
    const sum = rows
      .filter((r) => r.day.startsWith(m.month))
      .reduce((a, r) => a + r.grossSales, 0);
    return Math.abs(sum - m.grossSales) <= Math.max(m.grossSales * 0.03, 1);
  });
}

function applianceDaily(raw: any): DailySeries | null {
  const list: any[] = Array.isArray(raw?.orders) ? raw.orders : [];
  const dates = list
    .map((o) => String(o.date ?? "").slice(0, 10))
    .filter(Boolean);
  if (!dates.length) return null;
  const newest = dates.reduce((a, b) => (a > b ? a : b));
  const oldest = dates.reduce((a, b) => (a < b ? a : b));
  const from = addDays(oldest, 1); // the oldest day in the list may be cut off
  const rows = aggregateDaily(
    list
      .filter((o) => o.status === "Paid" && String(o.date).slice(0, 10) >= from)
      .map((o) => ({
        day: String(o.date).slice(0, 10),
        amount: Number(o.amount || 0),
      })),
  );
  return reconciles(rows, raw.monthly, from, newest)
    ? { rows, from, to: newest }
    : null;
}

const ORG_BY_DEPT: Record<string, string> = {
  vehicle: "Vehicles Division",
  musical: "Instruments Division",
  appliance: "Appliances Division",
};
async function loadAdmins() {
  try {
    await connectDB();
    const rows = await adminModel
      .find({})
      .select("fullName email dept status createdAt")
      .sort({ createdAt: 1 })
      .lean();
    return rows.map((a: any) => ({
      id: String(a._id),
      name: String(a.fullName ?? ""),
      email: String(a.email ?? ""),
      organization: ORG_BY_DEPT[a.dept] ?? "All Divisions",
      department:
        a.dept === "super" || a.dept === "none" ? "Operations" : "Sales",
      role: a.dept === "super" ? "Super Admin" : "Organization Admin",
      status: a.status === "verified" ? "Active" : "Invited",
      lastActive: day(a.createdAt),
    }));
  } catch {
    return [];
  }
}

const SNAPSHOT_MAX_MS = 10 * 60_000;
async function build(forceSync = false) {
  let syncError: string | null = null;
  if (saConfigured()) {
    const cur = await readVehicleSnapshot();
    const age = cur?.syncedAt ? Date.now() - cur.syncedAt : Infinity;
    if (forceSync || age > SNAPSHOT_MAX_MS) {
      const r: any = await syncVehicle();
      if (!r.ok) syncError = String(r.error ?? "Vehicle sync failed");
    }
  }
  const timings: Record<string, number> = {};
  const stale: string[] = [];
  const keep = async <T>(name: string, work: Promise<T | null>) => {
    const t0 = Date.now();
    const value = await work;
    timings[name] = Date.now() - t0;
    if (value) {
      lastGood[name] = value;
      return value;
    }
    if (lastGood[name]) {
      stale.push(name); // this source failed: show its previous numbers
      return lastGood[name] as T;
    }
    return null;
  };
  // Vehicle data comes from the superadmin's OWN db (a synced snapshot).
  // If SA_SUPABASE_* is not set yet, fall back to reading the vehicle db directly.
  const useSA = saConfigured();
  const snap = useSA ? readVehicleSnapshot() : Promise.resolve(null);
  const [
    appliance,
    applianceInventory,
    vehicle,
    musical,
    vehicleDetail,
    vehicleDailyRaw,
    admins,
  ] = await Promise.all([
    keep(
      "appliance",
      load(SOURCES.appliance, undefined, lastGood.appliance ? 4000 : 8000),
    ),
    keep(
      "applianceInventory",
      load(
        SOURCES.applianceInventory,
        undefined,
        lastGood.applianceInventory ? 4000 : 8000,
      ),
    ),
    keep(
      "vehicle",
      useSA ? snap.then((x) => x?.summary ?? null) : loadVehicle(),
    ),
    keep(
      "musical",
      load(
        SOURCES.musical,
        process.env.MUSICAL_API_TOKEN,
        lastGood.musical ? 4000 : 8000,
      ),
    ),
    keep(
      "vehicleDetail",
      useSA ? snap.then((x) => x?.detail ?? null) : loadVehicleDetail(),
    ),
    keep(
      "vehicleDaily",
      useSA ? snap.then((x) => x?.daily ?? null) : fetchVehicleDaily(),
    ),
    loadAdmins(),
  ]);
  const snapshotAt = (await snap)?.syncedAt ?? null;
  const vehicleDaily =
    vehicleDailyRaw &&
    reconciles(
      vehicleDailyRaw.rows,
      vehicle?.monthly,
      vehicleDailyRaw.from,
      vehicleDailyRaw.to,
    )
      ? vehicleDailyRaw
      : null;
  const {
    detail: musicalDetail,
    daily: musicalDailyRows,
    ...musicalSummary
  } = musical ?? {};
  const today = manilaDay(Date.now());
  const musicalDaily: DailySeries | null =
    Array.isArray(musicalDailyRows) && musicalDailyRows.length
      ? { rows: musicalDailyRows, from: addDays(today, -799), to: today }
      : null;
  const body = {
    appliance: summarize(appliance),
    vehicle,
    musical: musical ? musicalSummary : null,
    musicalDetail: musical
      ? {
          ...musicalDetail,
          activeCustomers: Number(musicalSummary.activeCustomers || 0),
          lowStock: Number(musicalSummary.lowStockAlerts || 0),
          marginPct:
            typeof musicalSummary.grossProfitMargin === "number"
              ? musicalSummary.grossProfitMargin
              : null,
        }
      : null,
    vehicleDetail,
    applianceDetail: applianceDetail(appliance, applianceInventory),
    daily: {
      musical: musicalDaily
        ? {
            ...musicalDaily,
            ok: reconciles(
              musicalDaily.rows,
              musicalSummary.monthly,
              musicalDaily.from,
              today,
            ),
          }
        : null,
      vehicle: vehicleDaily ? { ...vehicleDaily, ok: true } : null,
      appliance: (() => {
        const d = applianceDaily(appliance);
        return d ? { ...d, ok: true } : null;
      })(),
    },
    today,
    admins,
    sources: {
      stale,
      timings,
      vehicleDb: useSA ? "superadmin" : "direct",
      snapshotAt,
      syncError,
    },
  };
  return body;
}

function refresh(forceSync = false) {
  if (!inflight)
    inflight = build(forceSync)
      .then((body) => {
        cache = { at: Date.now(), body };
        return body;
      })
      .finally(() => {
        inflight = null;
      });
  return inflight;
}

export async function GET(req: NextRequest) {
  const admin = await getAdmin(req);
  if (!admin)
    return NextResponse.json(
      { success: false, message: "Unauthorized" },
      { status: 401 },
    );
  if (admin.dept !== "super")
    return NextResponse.json(
      { success: false, message: "Forbidden" },
      { status: 403 },
    );
  const force = req.nextUrl.searchParams.has("fresh");
  if (!force && cache) {
    const age = Date.now() - cache.at;
    if (age < FRESH_MS) return NextResponse.json(cache.body);
    if (age < STALE_MS) {
      after(() => refresh().catch(() => {}));
      return NextResponse.json(cache.body, {
        headers: { "X-Stats-Stale": "1" },
      });
    }
  }
  return NextResponse.json(await refresh(force));
}
