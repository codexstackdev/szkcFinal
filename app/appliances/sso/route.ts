import { getAdmin } from "@/lib/auth";
import { SignJWT } from "jose";
import { NextRequest, NextResponse } from "next/server";

export async function GET(req: NextRequest) {
  const admin = await getAdmin(req);
  const accountId = process.env.APPLIANCE_SSO_SUPERADMIN_ID?.trim();
  if (
    !admin ||
    admin.dept !== "super" ||
    !accountId ||
    String(admin._id) !== accountId
  ) {
    return new NextResponse("Appliance Manager access is unavailable.", {
      status: 403,
    });
  }

  const secret = new TextEncoder().encode(
    process.env.APPLIANCE_SSO_SECRET ?? "",
  );
  const origin = process.env.APPLIANCE_SSO_ORIGIN ?? "";
  const target = URL.canParse(origin) ? new URL(origin) : null;
  if (
    !target ||
    target.protocol !== "https:" ||
    target.origin !== origin ||
    secret.length < 32
  ) {
    return new NextResponse("Appliance sign-in is unavailable.", {
      status: 503,
    });
  }

  const token = await new SignJWT({ dept: "super" })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(accountId)
    .setIssuer("szkc-portal")
    .setAudience("szkc-appliance")
    .setIssuedAt()
    .setExpirationTime("60s")
    .setJti(crypto.randomUUID())
    .sign(secret);
  target.pathname = "/api/sso";
  target.searchParams.set("token", token);
  const response = NextResponse.redirect(target, 303);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
