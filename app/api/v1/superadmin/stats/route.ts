import { getAdmin } from "@/lib/auth";
import { sb } from "@/lib/vehicle";
import { connectDB } from "@/lib/connect";
import adminModel from "@/models/adminSchema";
import { after, NextRequest, NextResponse } from "next/server";

const https = (url?: string) => (url?.startsWith("https://") ? url : undefined);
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
let vehicleDailyCache: { at: number; value: DailySeries | null } | null = null;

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

async function loadVehicle() {
  const url = https(process.env.SUPABASE_URL);
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  try {
    const res = await fetch(`${url}/rest/v1/rpc/vehicle_sales_summary`, {
      method: "POST",
      headers: {
        apikey: key,

        ...(key.startsWith("eyJ") ? { Authorization: `Bearer ${key}` } : {}),
        "Content-Type": "application/json",
      },
      body: "{}",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

const peso = (n: number) => `₱${Math.round(n).toLocaleString("en-PH")}`;
const day = (v: unknown) => (v ? String(v).slice(0, 10) : "—");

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

async function loadVehicleDetail() {
  if (
    !https(process.env.SUPABASE_URL) ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  )
    return null;
  const q = async (path: string): Promise<any[]> => {
    try {
      const r = await sb(path);
      const j = r.ok ? await r.json() : [];
      return Array.isArray(j) ? j : [];
    } catch {
      return [];
    }
  };
  const [orders, products, customers, activity] = await Promise.all([
    q(
      "vehicle_orders?select=id,ordered_at,amount,status,customer_id,vehicle_customers(name),vehicle_products(margin_pct)&order=ordered_at.desc&limit=1000",
    ),
    q("vehicle_products?select=sku,name,stock,low_stock_at&order=name"),
    q("vehicle_customers?select=*"),
    q("vehicle_activity_log?order=created_at.desc&limit=100"),
  ]);
  const ORG = "Vehicles Division";
  const yearAgo = Date.now() - 365 * 86400000;

  const perCustomer = new Map<
    string,
    { n: number; ltv: number; last: number }
  >();
  let paidTotal = 0;
  let marginTotal = 0;
  for (const o of orders) {
    const id = String(o.customer_id ?? "");
    const c = perCustomer.get(id) ?? { n: 0, ltv: 0, last: 0 };
    c.n += 1;
    const amount = Number(o.amount || 0);
    if (o.status === "Paid") {
      c.ltv += amount;
      paidTotal += amount;
      marginTotal +=
        (amount * Number(o.vehicle_products?.margin_pct || 0)) / 100;
    }
    c.last = Math.max(c.last, new Date(o.ordered_at).getTime() || 0);
    perCustomer.set(id, c);
  }

  const lowItems = products.filter(
    (p) => Number(p.stock) < Number(p.low_stock_at ?? 0),
  );
  const customerRows = customers.map((c) => {
    const st = perCustomer.get(String(c.id)) ?? { n: 0, ltv: 0, last: 0 };
    return {
      name: String(c.name ?? "—"),
      email: String(c.email ?? c.phone ?? "—"),
      organization: ORG,
      orders: st.n,
      lifetimeValue: peso(st.ltv),
      status: st.last >= yearAgo ? "Active" : "Inactive",
    };
  });

  return {
    orders: orders.slice(0, 200).map((o) => ({
      id: String(o.id),
      customer: String(o.vehicle_customers?.name ?? "—"),
      organization: ORG,
      date: day(o.ordered_at),
      amount: peso(Number(o.amount || 0)),
      status: String(o.status ?? "Pending"),
    })),
    inventory: lowItems.map((p) => ({
      sku: String(p.sku),
      item: String(p.name),
      organization: ORG,
      department: "Vehicles",
      stock: Number(p.stock),
      reorder: Number(p.low_stock_at ?? 0),
      status: Number(p.stock) === 0 ? "Critical" : "Low stock",
    })),
    customers: customerRows,
    activities: activity.map((a) => ({
      action:
        String(a.action ?? "").replace(/[_-]+/g, " ") +
        (a.detail ? ` · ${a.detail}` : ""),
      user: String(a.actor ?? "System"),
      target: String(a.entity_id ?? a.entity ?? ""),
      time: day(a.created_at),
      type: a.entity === "inventory" ? "Inventory" : "Sales",
    })),
    activeCustomers: customerRows.filter((c) => c.status === "Active").length,
    lowStock: lowItems.length,
    marginPct: paidTotal > 0 ? (marginTotal / paidTotal) * 100 : null,
  };
}

type DailyRow = { day: string; grossSales: number; orders: number };
type DailySeries = { rows: DailyRow[]; from: string; to: string };

const manilaDay = (value: string | number | Date) =>
  new Date(new Date(value).getTime() + 8 * 3600_000).toISOString().slice(0, 10);
const addDays = (day: string, n: number) =>
  new Date(new Date(`${day}T00:00:00Z`).getTime() + n * 86400000)
    .toISOString()
    .slice(0, 10);

function aggregateDaily(items: { day: string; amount: number }[]): DailyRow[] {
  const map = new Map<string, DailyRow>();
  for (const { day, amount } of items) {
    const row = map.get(day) ?? { day, grossSales: 0, orders: 0 };
    row.grossSales += amount;
    row.orders += 1;
    map.set(day, row);
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day));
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

async function loadVehicleDaily(): Promise<DailySeries | null> {
  if (vehicleDailyCache && Date.now() - vehicleDailyCache.at < 5 * 60_000)
    return vehicleDailyCache.value;
  const value = await fetchVehicleDaily();
  if (value) vehicleDailyCache = { at: Date.now(), value };
  return value;
}

async function fetchVehicleDaily(): Promise<DailySeries | null> {
  if (
    !https(process.env.SUPABASE_URL) ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  )
    return null;
  const PAGE = 1000;
  const to = manilaDay(Date.now());
  const from = addDays(to, -799);
  const base = `vehicle_orders?select=ordered_at,amount&status=eq.Paid&ordered_at=gte.${from}T00:00:00%2B08:00&order=ordered_at.asc`;
  try {
    const first = await sb(base, {
      headers: { Range: `0-${PAGE - 1}`, Prefer: "count=exact" },
    });
    if (!first.ok) return null;
    const head: any[] = await first.json();
    const total = Number((first.headers.get("content-range") ?? "").split("/")[1]);
    const pages = Number.isFinite(total)
      ? Math.min(Math.ceil(total / PAGE), 40)
      : 1;
    const rest = await Promise.all(
      Array.from({ length: Math.max(pages - 1, 0) }, async (_, i) => {
        const r = await sb(base, {
          headers: { Range: `${(i + 1) * PAGE}-${(i + 2) * PAGE - 1}` },
        });
        return r.ok ? ((await r.json()) as any[]) : null;
      }),
    );
    if (rest.some((r) => r === null)) return null;
    const all = head.concat(...(rest as any[][]));
    const rows = aggregateDaily(
      all.map((o) => ({
        day: manilaDay(o.ordered_at),
        amount: Number(o.amount || 0),
      })),
    );
    return { rows, from, to };
  } catch {
    return null;
  }
}

function applianceDaily(raw: any): DailySeries | null {
  const list: any[] = Array.isArray(raw?.orders) ? raw.orders : [];
  const dates = list.map((o) => String(o.date ?? "").slice(0, 10)).filter(Boolean);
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

async function build() {
  const timings: Record<string, number> = {};
  const stale: string[] = [];
  const keep = async <T,>(name: string, work: Promise<T | null>) => {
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
  const [
    appliance,
    applianceInventory,
    vehicle,
    musical,
    vehicleDetail,
    vehicleDailyRaw,
    admins,
  ] =
    await Promise.all([
      keep("appliance", load(SOURCES.appliance, undefined, lastGood.appliance ? 4000 : 8000)),
      keep("applianceInventory", load(SOURCES.applianceInventory, undefined, lastGood.applianceInventory ? 4000 : 8000)),
      keep("vehicle", loadVehicle()),
      keep("musical", load(SOURCES.musical, process.env.MUSICAL_API_TOKEN, lastGood.musical ? 4000 : 8000)),
      keep("vehicleDetail", loadVehicleDetail()),
      keep("vehicleDaily", loadVehicleDaily()),
      loadAdmins(),
    ]);
  const vehicleDaily =
    vehicleDailyRaw &&
    reconciles(vehicleDailyRaw.rows, vehicle?.monthly, vehicleDailyRaw.from, vehicleDailyRaw.to)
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
        ? { ...musicalDaily, ok: reconciles(musicalDaily.rows, musicalSummary.monthly, musicalDaily.from, today) }
        : null,
      vehicle: vehicleDaily ? { ...vehicleDaily, ok: true } : null,
      appliance: (() => {
        const d = applianceDaily(appliance);
        return d ? { ...d, ok: true } : null;
      })(),
    },
    today,
    admins,
    sources: { stale, timings },
  };
  return body;
}

function refresh() {
  if (!inflight)
    inflight = build()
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
  return NextResponse.json(await refresh());
}