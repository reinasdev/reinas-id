import { redirect } from "next/navigation";
import { Badge, Card, CardHeader, ThemeToggle } from "@reinas/ui";
import { getCurrentUser } from "@/application/auth";
import { LogoutButton, ProfileForm } from "@/components/forms/auth-forms";
import { env } from "@/infrastructure/config/env";

export const dynamic = "force-dynamic";
export const metadata = { title: "Sua conta — Reinas ID" };

export default async function Conta() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (!user.name) redirect("/perfil");

  return (
    <div className="mx-auto w-full max-w-3xl space-y-6 p-4 md:p-8">
      <nav
        aria-label="Navegação principal"
        className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border)] pb-4"
      >
        <div className="space-y-1">
          <p className="text-xs font-semibold uppercase text-[var(--primary)]">
            account.index
          </p>
          <h1 className="text-2xl font-bold">Reinas ID</h1>
        </div>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          <LogoutButton />
        </div>
      </nav>

      <Card>
        <CardHeader
          eyebrow="account.identity"
          title={user.name}
          description={user.email}
          actions={<Badge variant="active">Sessão ativa</Badge>}
        />
      </Card>

      <Card tone="technical">
        <CardHeader
          eyebrow="account.profile"
          title="Nome exibido"
          description="Vale para todas as aplicações conectadas."
        />
        <ProfileForm
          continuePath="/conta"
          defaultName={user.name}
          submitLabel="Salvar nome"
        />
      </Card>

      <Card>
        <CardHeader
          eyebrow="account.clients"
          title="Aplicações conectadas"
          description="Aplicações autorizadas a trocar um código por uma sessão."
        />
        <ul className="space-y-2">
          {env.REINAS_ID_CLIENTS.map((client) => (
            <li
              key={client.id}
              className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-[var(--border)] bg-[var(--surface)] p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold">{client.name}</p>
                <p className="truncate text-xs text-[var(--muted)]">
                  {client.redirectUris[0]}
                </p>
              </div>
              <Badge variant="technical">{client.id}</Badge>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
