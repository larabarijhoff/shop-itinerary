import { createHash } from "crypto";

export const AUTH_COOKIE = "shop-auth";

export function expectedAuthToken(): string {
  const pw = process.env.SHOP_PASSWORD;
  if (!pw) throw new Error("SHOP_PASSWORD is not set");
  return createHash("sha256").update(pw).digest("hex");
}

export function isAuthTokenValid(token: string | undefined): boolean {
  if (!token) return false;
  try {
    return token === expectedAuthToken();
  } catch {
    return false;
  }
}
