"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent, type ReactNode } from "react";
import { Alert, Button, Field, Input } from "@reinas/ui";

function useSubmit<T>(endpoint: string, method: "POST" | "PATCH" = "POST") {
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function send(payload: unknown): Promise<T | null> {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(endpoint, {
        method,
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data: unknown = await response.json();
      if (!response.ok) throw new Error((data as { message?: string }).message);
      return data as T;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Erro inesperado");
      return null;
    } finally {
      setLoading(false);
    }
  }

  return { send, error, loading };
}

function FormShell({
  onSubmit,
  children,
  error,
  loading,
  submitLabel,
}: {
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
  error: string;
  loading: boolean;
  submitLabel: string;
}) {
  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {children}
      <Alert>{error}</Alert>
      <Button type="submit" className="w-full" disabled={loading}>
        {loading ? "Aguarde..." : submitLabel}
      </Button>
    </form>
  );
}

export function EmailForm({ verifyPath }: { verifyPath: string }) {
  const router = useRouter();
  const { send, error, loading } = useSubmit("/api/auth/request");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const email = String(new FormData(event.currentTarget).get("email") ?? "");
    if (await send({ email }))
      router.push(
        `${verifyPath}${verifyPath.includes("?") ? "&" : "?"}email=${encodeURIComponent(email)}`,
      );
  }

  return (
    <FormShell
      onSubmit={submit}
      error={error}
      loading={loading}
      submitLabel="Enviar código"
    >
      <Field label="Email" htmlFor="email">
        <Input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          placeholder="voce@empresa.com"
        />
      </Field>
    </FormShell>
  );
}

export function CodeForm({
  email,
  profilePath,
  continuePath,
}: {
  email: string;
  profilePath: string;
  continuePath: string;
}) {
  const router = useRouter();
  const { send, error, loading } =
    useSubmit<{ needsProfile: boolean }>("/api/auth/verify");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const code = String(new FormData(event.currentTarget).get("code") ?? "");
    const result = await send({ email, code });
    if (result) router.push(result.needsProfile ? profilePath : continuePath);
  }

  return (
    <FormShell
      onSubmit={submit}
      error={error}
      loading={loading}
      submitLabel="Entrar"
    >
      <Field label="Código de acesso" htmlFor="code">
        <Input
          id="code"
          name="code"
          inputMode="numeric"
          pattern="[0-9]{6}"
          maxLength={6}
          required
          autoFocus
          autoComplete="one-time-code"
          placeholder="000000"
          className="text-center text-lg tracking-[0.25em]"
        />
      </Field>
    </FormShell>
  );
}

export function ProfileForm({
  continuePath,
  defaultName = "",
  submitLabel = "Continuar",
}: {
  continuePath: string;
  defaultName?: string;
  submitLabel?: string;
}) {
  const router = useRouter();
  const { send, error, loading } = useSubmit("/api/auth/profile");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const name = String(new FormData(event.currentTarget).get("name") ?? "");
    if (await send({ name })) {
      router.push(continuePath);
      router.refresh();
    }
  }

  return (
    <FormShell
      onSubmit={submit}
      error={error}
      loading={loading}
      submitLabel={submitLabel}
    >
      <Field label="Como devemos chamar você?" htmlFor="name">
        <Input
          id="name"
          name="name"
          minLength={2}
          maxLength={100}
          required
          autoComplete="name"
          defaultValue={defaultName}
        />
      </Field>
    </FormShell>
  );
}

export function LogoutButton() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  async function signOut() {
    setLoading(true);
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
    router.refresh();
  }

  return (
    <Button variant="ghost" onClick={signOut} disabled={loading}>
      Sair
    </Button>
  );
}
