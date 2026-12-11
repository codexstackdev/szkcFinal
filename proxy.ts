import { NextRequest, NextResponse } from "next/server";
import { jwtVerify } from "jose";

type Dept = "vehicle" | "musical" | "appliance" | "super" | "none";

const DEPT_HOME: Record<Exclude<Dept, "none">, string> = {
  vehicle: "/vehicle",
  musical: "/musical",
  appliance: "/appliances",
  super: "/superadmin",
};

const APPLIANCE_ADMIN_URL =
  process.env.APPLIANCE_ADMIN_URL ??
  "https://appliance-store.nightmare52506.workers.dev/#admin/login?returnTo=admin%2Fdashboard";

const COOKIE_NAME = "tkn";
const secret = new TextEncoder().encode(process.env.SECRET_KEY);

async function getDept(token?: string): Promise<Dept | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    const dept = payload.dept as Dept | undefined;
    return dept ?? "none";
  } catch {
    return null;
  }
}

export async function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const token = req.cookies.get(COOKIE_NAME)?.value;
  const dept = await getDept(token);

  const isLoginPage = pathname === "/";
  const protectedBase = Object.values(DEPT_HOME).find(
    (base) => pathname === base || pathname.startsWith(base + "/"),
  );

  if (!dept) {
    if (isLoginPage) return NextResponse.next();
    const res = NextResponse.redirect(new URL("/", req.url));
    if (token) res.cookies.delete(COOKIE_NAME);
    return res;
  }

  if (dept === "none") {
    if (isLoginPage) return NextResponse.next();
    const url = new URL("/", req.url);
    url.searchParams.set("error", "no-department");
    const res = NextResponse.redirect(url);
    res.cookies.delete(COOKIE_NAME);
    return res;
  }

  const home = DEPT_HOME[dept];

  if (dept === "appliance" && isLoginPage) return NextResponse.next();

  if (dept === "appliance" && protectedBase === home) {
    return NextResponse.redirect(new URL(APPLIANCE_ADMIN_URL));
  }

  if (isLoginPage) {
    return NextResponse.redirect(new URL(home, req.url));
  }

  if (protectedBase && dept !== "super" && protectedBase !== home) {
    return NextResponse.redirect(new URL(home, req.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/",
    "/vehicle/:path*",
    "/musical/:path*",
    "/appliances/:path*",
    "/superadmin/:path*",
  ],
};
