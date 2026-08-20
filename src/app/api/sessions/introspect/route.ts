import { NextResponse } from "next/server";
import { introspect } from "@/application/auth";
import { assertClientCredentials } from "@/application/clients";
import { apiError } from "@/app/api/_shared";

/** Diz se o token de sessão continua válido e devolve o usuário. */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    assertClientCredentials(body.client_id, body.client_secret);
    return NextResponse.json(await introspect(body.token));
  } catch (e) {
    return apiError(e);
  }
}
