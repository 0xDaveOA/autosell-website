import * as jose from "jose";

export const ADMIN_COOKIE = "autosell_admin";

const ISSUER = "autosell:admin";
const AUDIENCE = "autosell:admin-dashboard";

function secretKey(): Uint8Array {
  const s = process.env.ADMIN_JWT_SECRET;
  if (!s) throw new Error("ADMIN_JWT_SECRET is not set");
  return new TextEncoder().encode(s);
}

export async function signAdminToken(): Promise<string> {
  return new jose.SignJWT({ role: "admin" })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setIssuer(ISSUER)
    .setAudience(AUDIENCE)
    .setExpirationTime("8h")
    .sign(secretKey());
}

export async function verifyAdminToken(token: string): Promise<boolean> {
  try {
    if (!process.env.ADMIN_JWT_SECRET) return false;
    // Pin the algorithm and check issuer/audience so a token minted for some
    // other purpose with the same secret can't be replayed as an admin session.
    const { payload } = await jose.jwtVerify(token, secretKey(), {
      algorithms: ["HS256"],
      issuer: ISSUER,
      audience: AUDIENCE,
    });
    // The `role` claim was previously signed but never checked on the way back in.
    return payload.role === "admin";
  } catch {
    return false;
  }
}
