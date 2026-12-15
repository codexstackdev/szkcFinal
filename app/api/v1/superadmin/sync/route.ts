import { getAdmin } from "@/lib/auth";
import { syncVehicle } from "@/lib/superadminSync";
import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  const admin = await getAdmin(req);
  if (!admin)
    return NextResponse.json({ success: false, message: "Unauthorized" }, { status: 401 });
  if (admin.dept !== "super")
    return NextResponse.json({ success: false, message: "Forbidden" }, { status: 403 });
  const result = await syncVehicle();
  return NextResponse.json(result, { status: result.ok ? 200 : 502 });
}
