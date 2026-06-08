import { NextResponse } from "next/server";
import { AUTH_COOKIE, expectedAuthToken, safeStringEqual } from "@/lib/auth";

export async function POST(request: Request) {
  const { password } = (await request.json()) as { password?: string };
  const configured = process.env.SHOP_PASSWORD;
  if (!configured || !password || !safeStringEqual(password, configured)) {
    return NextResponse.json({ error: "invalid" }, { status: 401 });
  }
  const response = NextResponse.json({ ok: true });
  response.cookies.set(AUTH_COOKIE, expectedAuthToken(), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return response;
}
