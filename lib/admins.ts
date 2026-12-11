import { NextRequest, NextResponse } from "next/server";
import { connectDB } from "@/lib/connect";
import { getAdmin } from "@/lib/auth";
import adminModel from "@/models/adminSchema";

export const DEPTS = ["vehicle", "musical", "appliance", "super", "none"] as const;
export type Dept = (typeof DEPTS)[number];
export const STATUSES = ["verified", "unverified"] as const;
export type AdminStatus = (typeof STATUSES)[number];

export type AdminRow = {
  id: string;
  name: string;
  email: string;
  dept: Dept;
  status: AdminStatus;
  added: string;
};

type AdminDoc = {
  _id: unknown;
  fullName?: string;
  email?: string;
  dept?: string;
  status?: string;
  createdAt?: Date;
};

// Only a verified superadmin may list or change admin accounts.
export async function requireSuperadmin(req: NextRequest) {
  const admin = await getAdmin(req);
  if (!admin)
    return {
      ok: false as const,
      res: NextResponse.json(
        { success: false, message: "Unauthorized" },
        { status: 401 },
      ),
    };
  if (admin.dept !== "super")
    return {
      ok: false as const,
      res: NextResponse.json(
        { success: false, message: "Forbidden" },
        { status: 403 },
      ),
    };
  return { ok: true as const, admin };
}

export async function listAdmins(): Promise<AdminRow[]> {
  await connectDB();
  const rows = (await adminModel
    .find({})
    .select("fullName email dept status createdAt")
    .sort({ createdAt: 1 })
    .lean()) as unknown as AdminDoc[];
  return rows.map((a) => ({
    id: String(a._id),
    name: String(a.fullName ?? ""),
    email: String(a.email ?? ""),
    dept: DEPTS.includes(a.dept as Dept) ? (a.dept as Dept) : "none",
    status: a.status === "verified" ? "verified" : "unverified",
    added: a.createdAt ? new Date(a.createdAt).toISOString().slice(0, 10) : "—",
  }));
}
