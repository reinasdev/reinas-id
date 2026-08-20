import { redirect } from "next/navigation";
import { AuthShell, Alert, Card, CardHeader } from "@reinas/ui";
import { getCurrentUser, issueAuthCode } from "@/application/auth";
import { resolveAuthorizeRequest } from "@/application/clients";
import {
  authorizeQuery,
  redirectWithCode,
  type AuthorizeParams,
} from "@/domain/authorize";

export const dynamic = "force-dynamic";

/**
 * Ponto de entrada e de retomada do login. Encaminha para a etapa que falta
 * e, quando tudo está pronto, devolve o código de autorização à aplicação.
 */
export default async function Authorize({
  searchParams,
}: {
  searchParams: Promise<AuthorizeParams>;
}) {
  const params = await searchParams;
  const request = resolveAuthorizeRequest({
    clientId: params.client_id,
    redirectUri: params.redirect_uri,
  });

  if (!request)
    return (
      <AuthShell>
        <Card tone="technical" className="w-full max-w-md space-y-4">
          <CardHeader
            eyebrow="authorize.rejected"
            title="Aplicação não autorizada"
            description="O client_id ou o redirect_uri informado não está cadastrado no reinas-id."
          />
          <Alert>Verifique a configuração de REINAS_ID_CLIENTS.</Alert>
        </Card>
      </AuthShell>
    );

  const query = authorizeQuery(params);
  const user = await getCurrentUser();
  if (!user) redirect(`/login${query}`);
  if (!user.name) redirect(`/perfil${query}`);

  const code = await issueAuthCode(user.id, request.client.id, request.redirectUri);
  redirect(redirectWithCode(request.redirectUri, code, params.state));
}
