import { sb } from "@/lib/vehicle";

export const https = (url?: string) => (url?.startsWith("https://") ? url : undefined);

export const peso = (n: number) => `₱${Math.round(n).toLocaleString("en-PH")}`;
export const day = (v: unknown) => (v ? String(v).slice(0, 10) : "—");

export async function loadVehicle() {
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

export async function loadVehicleDetail() {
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

export type DailyRow = { day: string; grossSales: number; orders: number };
export type DailySeries = { rows: DailyRow[]; from: string; to: string };

export const manilaDay = (value: string | number | Date) =>
  new Date(new Date(value).getTime() + 8 * 3600_000).toISOString().slice(0, 10);
export const addDays = (day: string, n: number) =>
  new Date(new Date(`${day}T00:00:00Z`).getTime() + n * 86400000)
    .toISOString()
    .slice(0, 10);

export function aggregateDaily(items: { day: string; amount: number }[]): DailyRow[] {
  const map = new Map<string, DailyRow>();
  for (const { day, amount } of items) {
    const row = map.get(day) ?? { day, grossSales: 0, orders: 0 };
    row.grossSales += amount;
    row.orders += 1;
    map.set(day, row);
  }
  return [...map.values()].sort((a, b) => a.day.localeCompare(b.day));
}

export async function fetchVehicleDaily(): Promise<DailySeries | null> {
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

