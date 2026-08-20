import { NextResponse } from "next/server";
import { exchangeAuthCode } from "@/application/auth";
import { assertClientCredentials } from "@/application/clients";
import { apiError } from "@/app/api/_shared";

/** Troca servidor-a-servidor: código de uso único por token de sessão. */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const client = assertClientCredentials(body.client_id, body.client_secret);
    const result = await exchangeAuthCode(
      body.code,
      client,
      body.redirect_uri,
    );
    return NextResponse.json({
      token: result.token,
      expires_at: result.expiresAt.toISOString(),
      user: result.user,
    });
  } catch (e) {
    return apiError(e);
  }
}
