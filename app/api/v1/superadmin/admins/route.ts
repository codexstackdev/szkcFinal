import { NextRequest, NextResponse } from "next/server";
import { listAdmins, requireSuperadmin } from "@/lib/admins";

export async function GET(req: NextRequest) {
  const auth = await requireSuperadmin(req);
  if (!auth.ok) return auth.res;
  try {
    return NextResponse.json(
      { success: true, admins: await listAdmins() },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return NextResponse.json(
      { success: false, message: "Server Unreachable" },
      { status: 500 },
    );
  }
}
