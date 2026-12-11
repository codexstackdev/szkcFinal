import { NextRequest, NextResponse } from "next/server";
import mongoose from "mongoose";
import { connectDB } from "@/lib/connect";
import adminModel from "@/models/adminSchema";
import {
  DEPTS,
  STATUSES,
  listAdmins,
  requireSuperadmin,
  type AdminStatus,
  type Dept,
} from "@/lib/admins";

const fail = (message: string, status = 400) =>
  NextResponse.json({ success: false, message }, { status });

// Set an admin's organization (dept) and/or access (status).
// "verified" = can log in, "unverified" = no access.
export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const auth = await requireSuperadmin(req);
  if (!auth.ok) return auth.res;

  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return fail("Invalid admin id");

  const body = (await req.json().catch(() => null)) as {
    dept?: unknown;
    status?: unknown;
  } | null;
  if (!body || typeof body !== "object") return fail("Invalid parameters");

  const dept = body.dept;
  const status = body.status;
  if (dept === undefined && status === undefined)
    return fail("Nothing to update");
  if (dept !== undefined && !DEPTS.includes(dept as Dept))
    return fail("Invalid organization");
  if (status !== undefined && !STATUSES.includes(status as AdminStatus))
    return fail("Invalid status");

  try {
    await connectDB();
    const target = await adminModel.findById(id).select("dept status");
    if (!target) return fail("Admin not found", 404);

    // A superadmin can't lock themselves out or demote themselves. Because
    // the caller is always a verified superadmin, this also means at least
    // one active superadmin always remains.
    if (String(target._id) === String(auth.admin._id))
      return fail("You can't change your own access");

    const nextDept = (dept ?? target.dept) as Dept;
    const nextStatus = (status ?? target.status) as AdminStatus;
    if (nextStatus === "verified" && nextDept === "none")
      return fail("An active admin needs an organization");

    await adminModel.updateOne(
      { _id: target._id },
      { $set: { dept: nextDept, status: nextStatus } },
    );
    return NextResponse.json({ success: true, admins: await listAdmins() });
  } catch {
    return fail("Server Unreachable", 500);
  }
}
