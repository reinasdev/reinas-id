import { NextResponse } from "next/server";
import { verifyMagicCode } from "@/application/auth";
import { apiError, assertSameOrigin } from "@/app/api/_shared";
import { assertRateLimit } from "@/infrastructure/security/rate-limit";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertRateLimit(
      `verify:${request.headers.get("x-forwarded-for") ?? "local"}`,
      20,
      60_000,
    );
    const { email, code } = await request.json();
    const user = await verifyMagicCode(email, code);
    return NextResponse.json({ ok: true, needsProfile: !user.name });
  } catch (e) {
    return apiError(e);
  }
}
