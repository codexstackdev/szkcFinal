import { saConfigured, saFetch } from "@/lib/superadminDb";
import {
  fetchVehicleDaily,
  loadVehicle,
  loadVehicleDetail,
} from "@/lib/vehicleSource";

export type VehicleSnapshot = {
  summary: any | null;
  detail: any | null;
  daily: any | null;
  syncedAt: number | null;
};

// Read-only copy of the vehicle division, stored in the superadmin's own DB.
export async function readVehicleSnapshot(): Promise<VehicleSnapshot | null> {
  if (!saConfigured()) return null;
  try {
    const r = await saFetch(
      "sa_snapshots?division=eq.vehicle&select=kind,payload,synced_at",
    );
    if (!r.ok) return null;
    const rows: any[] = await r.json();
    const get = (k: string) => rows.find((x) => x.kind === k)?.payload ?? null;
    const times = rows.map((x) => new Date(x.synced_at).getTime());
    return {
      summary: get("summary"),
      detail: get("detail"),
      daily: get("daily"),
      syncedAt: times.length ? Math.min(...times) : null,
    };
  } catch {
    return null;
  }
}

// Pull from the existing vehicle Supabase (read-only) and save into the superadmin DB.
export async function syncVehicle() {
  if (!saConfigured()) return { ok: false, error: "SA database not configured" };
  const [summary, detail, daily] = await Promise.all([
    loadVehicle(),
    loadVehicleDetail(),
    fetchVehicleDaily(),
  ]);
  const now = new Date().toISOString();
  const rows = (
    [
      ["summary", summary],
      ["detail", detail],
      ["daily", daily],
    ] as const
  )
    .filter(([, v]) => v)
    .map(([kind, payload]) => ({
      division: "vehicle",
      kind,
      payload,
      synced_at: now,
    }));
  if (!rows.length) {
    await log("vehicle", false, "source returned nothing");
    return { ok: false, error: "Vehicle source returned no data" };
  }
  try {
    const r = await saFetch("sa_snapshots?on_conflict=division,kind", {
      method: "POST",
      headers: { Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(rows),
    });
    if (!r.ok) {
      const msg = (await r.text()).slice(0, 200);
      await log("vehicle", false, msg);
      return { ok: false, error: msg };
    }
    await log("vehicle", true, rows.map((x) => x.kind).join(","));
    return { ok: true, synced: rows.map((x) => x.kind), at: now };
  } catch (e) {
    return { ok: false, error: String(e) };
  }
}

async function log(division: string, ok: boolean, note: string) {
  try {
    await saFetch("sa_sync_log", {
      method: "POST",
      headers: { Prefer: "return=minimal" },
      body: JSON.stringify({ division, ok, note }),
    });
  } catch {}
}
