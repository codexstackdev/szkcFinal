import { SignJWT } from "jose";

export async function musicalSsoUrl(a: {
  id: string;
  email: string;
  name?: string;
}) {
  const token = await new SignJWT({
    email: a.email,
    name: a.name ?? "",
    dept: "musical",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(a.id)
    .setIssuer("szkc-portal")
    .setAudience("szkc-musical")
    .setIssuedAt()
    .setExpirationTime("60s")
    .setJti(crypto.randomUUID())
    .sign(new TextEncoder().encode(process.env.MUSICAL_SSO_SECRET!));
  return `${process.env.MUSICAL_ADMIN_URL}/api/sso?token=${token}`;
}
