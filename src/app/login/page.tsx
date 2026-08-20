import { AuthShell, Alert, Card, CardHeader } from "@reinas/ui";
import { EmailForm } from "@/components/forms/auth-forms";
import { findClient } from "@/application/clients";
import { authorizeQuery, type AuthorizeParams } from "@/domain/authorize";

export const metadata = { title: "Entrar — Reinas ID" };

export default async function Login({
  searchParams,
}: {
  searchParams: Promise<AuthorizeParams>;
}) {
  const params = await searchParams;
  const query = authorizeQuery(params);
  const client = findClient(params.client_id);

  return (
    <AuthShell>
      <Card tone="technical" className="w-full max-w-md">
        <CardHeader
          eyebrow="login.request"
          title="Reinas ID"
          description={
            client
              ? `Entre para continuar em ${client.name}.`
              : "Entre com seu email para receber um código de acesso."
          }
        />
        <Alert tone="info" className="mb-4">
          auth.mode=passwordless
        </Alert>
        <EmailForm verifyPath={`/verify${query}`} />
      </Card>
    </AuthShell>
  );
}
