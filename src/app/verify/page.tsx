import { AuthShell, Card, CardHeader } from "@reinas/ui";
import { CodeForm } from "@/components/forms/auth-forms";
import {
  authorizeQuery,
  continueTo,
  type AuthorizeParams,
} from "@/domain/authorize";

export const metadata = { title: "Confira seu email — Reinas ID" };

export default async function Verify({
  searchParams,
}: {
  searchParams: Promise<AuthorizeParams & { email?: string }>;
}) {
  const params = await searchParams;
  const query = authorizeQuery(params);
  const email = params.email ?? "";

  return (
    <AuthShell>
      <Card tone="technical" className="w-full max-w-md">
        <CardHeader
          eyebrow="login.verify"
          title="Confira seu email"
          description={
            <>
              Enviamos um código de 6 dígitos para{" "}
              <span className="text-[var(--primary)]">{email}</span>.
            </>
          }
        />
        <CodeForm
          email={email}
          profilePath={`/perfil${query}`}
          continuePath={continueTo(params)}
        />
      </Card>
    </AuthShell>
  );
}
