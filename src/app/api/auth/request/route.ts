import { NextResponse } from "next/server";
import { requestMagicCode } from "@/application/auth";
import { apiError, assertSameOrigin } from "@/app/api/_shared";
import { env } from "@/infrastructure/config/env";
import { assertRateLimit } from "@/infrastructure/security/rate-limit";

export async function POST(request: Request) {
  try {
    assertSameOrigin(request);
    assertRateLimit(
      `magic:${request.headers.get("x-forwarded-for") ?? "local"}`,
      env.MAGIC_CODE_RATE_LIMIT,
      env.MAGIC_CODE_RATE_WINDOW_SECONDS * 1000,
    );
    const { email } = await request.json();
    return NextResponse.json(await requestMagicCode(email));
  } catch (e) {
    return apiError(e);
  }
}
