import { NextResponse } from "next/server";
import { revokeSession } from "@/application/auth";
import { assertClientCredentials } from "@/application/clients";
import { apiError } from "@/app/api/_shared";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    assertClientCredentials(body.client_id, body.client_secret);
    await revokeSession(body.token);
    return NextResponse.json({ ok: true });
  } catch (e) {
    return apiError(e);
  }
}
