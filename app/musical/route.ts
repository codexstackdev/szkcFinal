import { getAdmin } from "@/lib/auth";
import { musicalSsoUrl } from "@/lib/musicalSso";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const admin = await getAdmin(req);
  const base = process.env.MUSICAL_ADMIN_URL;
  if (
    !admin ||
    admin.dept !== "musical" ||
    !base?.startsWith("https://") ||
    !process.env.MUSICAL_SSO_SECRET
  )
    return NextResponse.redirect(new URL("/", req.url));
  const url = await musicalSsoUrl({
    id: String(admin._id),
    email: admin.email,
    name: admin.fullName,
  });
  const res = NextResponse.redirect(url);
  res.headers.set("Cache-Control", "no-store");
  res.headers.set("Referrer-Policy", "no-referrer");
  return res;
}
