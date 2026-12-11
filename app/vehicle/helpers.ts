export const TODAY = new Date();
TODAY.setHours(23, 59, 59, 999);

export type Order = {
  id: string;
  date: string;
  customer: string;
  customerId: string;
  model: string;
  category: string;
  amount: number;
  payment: string;
  financing: string;
  status: string;
  city: string;
  staff: string;
  testDrives: number;
  walkIns: number;
  service: number;
  email?: string;
  phone?: string;
  channel?: string;
  unitId?: string;
  notes?: string;
};
export type StockItem = {
  id: string;
  model: string;
  category: string;
  color: string;
  year: string | number;
  price: number;
  status: string;
  days: number;
  date: string;
};
export type Customer = {
  id: string;
  name: string;
  contact: string;
  city: string;
  segment: string;
};
export type StaffMember = { name: string; role: string; email: string };
export type ActivityItem = {
  key: string;
  ref: string;
  staff: string;
  action: "Financing" | "Inventory" | "Order";
  text: string;
  date: string;
  order?: Order;
};

export const STATUS_UI: Record<string, string> = {
  Paid: "Delivered",
  Processing: "Approved",
  Pending: "Pending",
  Cancelled: "Cancelled",
};
export const STATUS_DB: Record<string, string> = {
  Delivered: "Paid",
  Approved: "Processing",
  Pending: "Pending",
  Cancelled: "Cancelled",
};
export const isFinanced = (method?: string) =>
  method === "Bank Financing" || method === "In-house Installment";

const day = (v: unknown) => (v ? String(v).slice(0, 10) : "");

export function mapOrder(o: any): Order {
  const customer = o.vehicle_customers?.name ?? "Unknown customer";
  const payment = isFinanced(o.payment_method) ? "Financed" : "Cash";
  return {
    id: String(o.id),
    date: day(o.ordered_at),
    customer,
    customerId: String(o.customer_id ?? customer),
    model: o.vehicle_products?.name ?? "—",
    category: o.vehicle_products?.category ?? "Other",
    amount: Number(o.amount || 0),
    payment,
    financing:
      payment === "Cash"
        ? "Not applicable"
        : (o.financing_status ?? "Not applicable"),
    status: STATUS_UI[o.status] ?? String(o.status ?? "Pending"),
    city: o.city ?? "—",
    staff: o.vehicle_staff?.name ?? "—",
    testDrives: Number(o.test_drives || 0),
    walkIns: Number(o.walk_ins || 0),
    service: Number(o.service_visits ?? 0),
    email: o.vehicle_customers?.email ?? "—",
    phone: o.vehicle_customers?.phone ?? "—",
    channel: o.channel ?? "Walk-in",
    unitId: o.unit_id ?? "",
    notes: o.notes ?? "",
  };
}

export function journeySteps(
  o: Order,
): { label: string; done: boolean; note: string }[] {
  const delivered = o.status === "Delivered";
  if (o.channel === "Online") {
    if (o.status === "Cancelled") {
      return [
        { label: "Reserved online", done: true, note: o.date },
        {
          label: "Reservation cancelled",
          done: true,
          note: "Vehicle released back to stock",
        },
      ];
    }
    const visited = o.status === "Approved" || delivered;
    return [
      { label: "Reserved online", done: true, note: o.date },
      {
        label: "Dealership visit and test drive",
        done: visited,
        note: visited ? "Completed" : "Waiting for the customer",
      },
      {
        label: "Payment and paperwork",
        done: delivered,
        note: delivered ? "Completed" : "Pending",
      },
      {
        label: "Vehicle delivered",
        done: delivered,
        note: delivered ? "Delivered" : "Awaiting delivery",
      },
    ];
  }
  const last = delivered
    ? "Vehicle delivered"
    : o.status === "Cancelled"
      ? "Order cancelled"
      : "Awaiting delivery";
  return [
    { label: "Order placed", done: true, note: o.date },
    { label: "Test drive completed", done: true, note: "Completed" },
    {
      label:
        o.payment === "Financed"
          ? "Financing reviewed"
          : "Cash payment confirmed",
      done: true,
      note: "Completed",
    },
    { label: last, done: delivered, note: o.status },
  ];
}

export const hasServiceField = (rows: any[]) =>
  rows.some((o) => o.service_visits !== undefined);

export function mapStock(u: any): StockItem {
  return {
    id: String(u.id),
    model: u.model ?? "—",
    category: u.category ?? "Other",
    color: u.color ?? "—",
    year: u.model_year ?? "—",
    price: Number(u.price || 0),
    status: u.status ?? "In Stock",
    days: Number(u.days_in_stock || 0),
    date: day(u.added_at ?? u.created_at),
  };
}

export function mapActivity(rows: any[], orders: Order[]): ActivityItem[] {
  return rows.map((a, i) => {
    const entity = String(a.entity ?? "");
    const action = String(a.action ?? "");
    const detail = String(a.detail ?? "");
    const text = `${`${action}`.replace(/[_-]+/g, " ")}${detail ? ` · ${detail}` : ""}`;
    const category: ActivityItem["action"] = /financ/i.test(
      `${action} ${detail}`,
    )
      ? "Financing"
      : /inventor|stock|vehicle(?!_order)/i.test(entity) &&
          !/order/i.test(entity)
        ? "Inventory"
        : "Order";
    const ref = String(a.entity_id ?? entity ?? "");
    return {
      key: String(a.id ?? `${ref}-${i}`),
      ref,
      staff: String(a.actor ?? "System"),
      action: category,
      text,
      date: day(a.created_at),
      order: orders.find((o) => o.id === ref),
    };
  });
}

export const money = (n: number, compact = false) =>
  compact
    ? `₱${
        n >= 1e6
          ? (n / 1e6).toFixed(2) + "M"
          : n >= 1000
            ? (n / 1000).toFixed(0) + "K"
            : n.toLocaleString()
      }`
    : `₱${n.toLocaleString("en-PH", { maximumFractionDigits: 0 })}`;
export const sum = (rows: Order[]) => rows.reduce((a, o) => a + o.amount, 0);
export const sales = (rows: Order[]) =>
  rows.filter((o) => o.status === "Delivered");
export const group = (
  rows: Order[],
  field: "category" | "city" | "model" | "payment",
) =>
  [...new Set(rows.map((o) => o[field]))]
    .map((name) => ({
      name,
      value: rows.filter((o) => o[field] === name).length,
      revenue: sum(rows.filter((o) => o[field] === name)),
    }))
    .sort((a, b) => b.value - a.value);
export function rangeStart(range: string, custom: string) {
  const date = new Date(TODAY);
  date.setHours(0, 0, 0, 0);
  if (range === "Custom") return new Date(custom + "T00:00:00");
  if (range === "YTD") return new Date(date.getFullYear(), 0, 1);
  if (range === "12M")
    return new Date(date.getFullYear(), date.getMonth() - 11, 1);
  date.setDate(
    date.getDate() -
      (({ Today: 0, "7D": 6, "30D": 29, "90D": 89 } as Record<string, number>)[
        range
      ] ?? 29),
  );
  return date;
}
export function monthly(rows: Order[]) {
  return Array.from({ length: 12 }, (_, i) => {
    const date = new Date(TODAY.getFullYear(), TODAY.getMonth() - 11 + i, 1);
    const prefix = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const month = rows.filter((o) => o.date.startsWith(prefix));
    const closed = sales(month);
    return {
      name: date.toLocaleDateString("en", { month: "short" }),
      revenue: sum(closed),
      units: closed.length,
      financing: closed.length
        ? Math.round(
            (closed.filter((o) => o.payment === "Financed").length /
              closed.length) *
              100,
          )
        : 0,
      service: month.reduce((s, o) => s + o.service, 0),
      drives: month.reduce((s, o) => s + o.testDrives, 0),
    };
  });
}
