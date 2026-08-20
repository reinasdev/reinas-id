import { NextResponse } from "next/server";
import { updateNameByToken } from "@/application/auth";
import { assertClientCredentials } from "@/application/clients";
import { apiError } from "@/app/api/_shared";

/** Permite que a aplicação cliente atualize o nome do usuário logado. */
export async function PATCH(request: Request) {
  try {
    const body = await request.json();
    assertClientCredentials(body.client_id, body.client_secret);
    const user = await updateNameByToken(body.token, body.name);
    return NextResponse.json({ ok: true, user });
  } catch (e) {
    return apiError(e);
  }
}
