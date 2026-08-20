import { redirect } from "next/navigation";
import { AuthShell, Card, CardHeader } from "@reinas/ui";
import { getCurrentUser } from "@/application/auth";
import { ProfileForm } from "@/components/forms/auth-forms";
import {
  authorizeQuery,
  continueTo,
  type AuthorizeParams,
} from "@/domain/authorize";

export const dynamic = "force-dynamic";
export const metadata = { title: "Primeiro acesso — Reinas ID" };

export default async function Perfil({
  searchParams,
}: {
  searchParams: Promise<AuthorizeParams>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (!user) redirect(`/login${authorizeQuery(params)}`);

  return (
    <AuthShell>
      <Card tone="technical" className="w-full max-w-md">
        <CardHeader
          eyebrow="profile.setup"
          title="Primeiro acesso"
          description="Defina o nome exibido nas aplicações."
        />
        <ProfileForm
          continuePath={continueTo(params)}
          defaultName={user.name ?? ""}
        />
      </Card>
    </AuthShell>
  );
}
