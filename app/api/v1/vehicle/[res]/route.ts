import { after, NextRequest, NextResponse } from "next/server";
import { sb, vehicleAdmin } from "@/lib/vehicle";
import { saConfigured } from "@/lib/superadminDb";
import { syncVehicle } from "@/lib/superadminSync";

const Q: Record<string, string> = {
  products: "vehicle_products?order=name",
  customers: "vehicle_customer_stats?order=total_spend.desc",
  orders:
    "vehicle_orders?select=*,vehicle_customers(name,email,phone),vehicle_products(name,category),vehicle_staff(name)&order=ordered_at.desc&limit=1000",
  staff: "vehicle_staff_stats?order=name",
  inventory: "vehicle_inventory?order=added_at.desc&limit=1000",
  settings: "vehicle_settings?order=key",
  activity: "vehicle_activity_log?order=created_at.desc&limit=100",
};
const STATUSES = ["Paid", "Processing", "Pending", "Cancelled"];
const deny = (s: number) =>
  NextResponse.json(
    { success: false, message: s === 401 ? "Unauthorized" : "Forbidden" },
    { status: s },
  );

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ res: string }> },
) {
  const admin = await vehicleAdmin(req);
  if (!admin) return deny(401);
  const { res } = await params;
  try {
    if (res === "summary") {
      const r = await sb("rpc/vehicle_sales_summary", {
        method: "POST",
        body: "{}",
      });
      return NextResponse.json(await r.json(), { status: r.ok ? 200 : 502 });
    }
    if (!Q[res]) return deny(403);
    const r = await sb(Q[res]);
    return NextResponse.json(await r.json(), { status: r.ok ? 200 : 502 });
  } catch {
    return NextResponse.json(
      { success: false, message: "Server Unreachable" },
      { status: 500 },
    );
  }
}

const SETTING_KEYS = [
  "store_name",
  "store_location",
  "currency",
  "notifications",
];
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ res: string }> },
) {
  const admin = await vehicleAdmin(req);
  if (!admin) return deny(401);
  const { res } = await params;
  const body = await req.json();
  if (res === "settings") {
    if (!SETTING_KEYS.includes(body.key)) return deny(403);
    const r = await sb("vehicle_settings?on_conflict=key", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates" },
      body: JSON.stringify({
        key: body.key,
        value: body.value,
        updated_at: new Date().toISOString(),
      }),
    });
    return NextResponse.json({ success: r.ok }, { status: r.ok ? 200 : 502 });
  }
  if (
    res !== "orders" ||
    typeof body.id !== "string" ||
    !STATUSES.includes(body.status)
  )
    return deny(403);
  const r = await sb(`vehicle_orders?id=eq.${encodeURIComponent(body.id)}`, {
    method: "PATCH",
    body: JSON.stringify({ status: body.status }),
  });
  // keep the superadmin's copy in step with this change
  if (r.ok && saConfigured()) after(() => syncVehicle().catch(() => {}));
  return NextResponse.json({ success: r.ok }, { status: r.ok ? 200 : 502 });
}
