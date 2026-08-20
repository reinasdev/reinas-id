import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import path from "node:path";
import { waitForHydration } from "./hydration";

const mailpitUrl = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";
const screenshotRoot = path.resolve(
  __dirname,
  "../../test-results/screenshots",
);

const CLIENT_ID = "reinas-poker";
const REDIRECT_URI = "http://localhost:3000/auth/callback";
const CLIENT_SECRET =
  process.env.REINAS_ID_CLIENT_SECRET ?? "development-client-secret-change-me";

type MailpitMessage = { To: Array<{ Address: string }>; Snippet: string };

async function magicCode(request: APIRequestContext, email: string) {
  const read = async () => {
    const response = await request.get(`${mailpitUrl}/api/v1/messages`);
    const body = (await response.json()) as { messages: MailpitMessage[] };
    return body.messages
      .find((message) =>
        message.To.some((recipient) => recipient.Address === email),
      )
      ?.Snippet.match(/\b\d{6}\b/)?.[0];
  };
  await expect.poll(read, { timeout: 15_000 }).toMatch(/^\d{6}$/);
  return (await read())!;
}

async function capture(page: Page, name: string) {
  await page.waitForLoadState("domcontentloaded");
  await page
    .addStyleTag({
      content:
        "nextjs-portal,[data-nextjs-toast],[data-nextjs-dialog-overlay]{display:none!important}",
    })
    .catch(() => undefined);
  await page.waitForTimeout(200);
  // Cada projeto grava na sua pasta: senão o mobile sobrescreve o desktop.
  await page.screenshot({
    path: path.join(screenshotRoot, test.info().project.name, `${name}.png`),
    fullPage: true,
  });
}

const newEmail = (prefix: string) =>
  `${prefix}-${crypto.randomUUID().slice(0, 8)}@example.test`;

test("primeiro acesso vai de login a conta, passando por código e perfil", async ({
  page,
  request,
}) => {
  test.slow();
  const email = newEmail("id-novo");

  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Reinas ID" })).toBeVisible();
  await expect(page.getByText("auth.mode=passwordless")).toBeVisible();
  await capture(page, "01-login");

  await waitForHydration(page);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page).toHaveURL(/\/verify/);
  await expect(page.getByText(email)).toBeVisible();
  await capture(page, "02-verificacao");

  await waitForHydration(page);
  await page
    .getByRole("textbox", { name: "Código de acesso" })
    .fill(await magicCode(request, email));
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page).toHaveURL(/\/perfil/);
  await capture(page, "03-primeiro-acesso");
  await waitForHydration(page);
  await page.getByLabel("Como devemos chamar você?").fill("Ada Lovelace");
  await page.getByRole("button", { name: "Continuar" }).click();

  await expect(page).toHaveURL(/\/conta$/);
  await expect(page.getByRole("heading", { name: "Ada Lovelace" })).toBeVisible();
  await expect(page.getByText(email)).toBeVisible();
  await expect(page.getByText("Planning Poker")).toBeVisible();
  await capture(page, "04-conta");
});

test("código inválido não abre sessão", async ({ page, request }) => {
  const email = newEmail("id-invalido");

  await page.goto("/login");
  await waitForHydration(page);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Enviar código" }).click();
  await expect(page).toHaveURL(/\/verify/);

  const correct = await magicCode(request, email);
  const wrong = correct === "000000" ? "000001" : "000000";
  await waitForHydration(page);
  await page.getByRole("textbox", { name: "Código de acesso" }).fill(wrong);
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page.getByText(/Código inválido ou expirado/i)).toBeVisible();
  await expect(page).toHaveURL(/\/verify/);
  await capture(page, "05-codigo-invalido");
});

test("aplicação não cadastrada é recusada no authorize", async ({ page }) => {
  await page.goto(
    "/authorize?client_id=nao-existe&redirect_uri=http%3A%2F%2Fevil.test%2Fcb",
  );
  await expect(
    page.getByRole("heading", { name: "Aplicação não autorizada" }),
  ).toBeVisible();
  await capture(page, "06-aplicacao-recusada");
});

test("redirect_uri fora da lista é recusado mesmo com client válido", async ({
  page,
}) => {
  await page.goto(
    `/authorize?client_id=${CLIENT_ID}&redirect_uri=http%3A%2F%2Fevil.test%2Fcb`,
  );
  await expect(
    page.getByRole("heading", { name: "Aplicação não autorizada" }),
  ).toBeVisible();
});

test("authorize devolve um código de uso único para a aplicação", async ({
  page,
  request,
}) => {
  test.slow();
  const email = newEmail("id-authorize");
  const authorize = `/authorize?client_id=${CLIENT_ID}&redirect_uri=${encodeURIComponent(REDIRECT_URI)}&state=%2Fsp01`;

  // Sem sessão, o authorize manda para o login carregando o fluxo.
  await page.goto(authorize);
  await expect(page).toHaveURL(/\/login\?/);
  await expect(page.getByText("Entre para continuar em Planning Poker")).toBeVisible();
  await capture(page, "07-login-com-aplicacao");

  await waitForHydration(page);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Enviar código" }).click();
  await waitForHydration(page);
  await page
    .getByRole("textbox", { name: "Código de acesso" })
    .fill(await magicCode(request, email));
  await page.getByRole("button", { name: "Entrar", exact: true }).click();

  await expect(page).toHaveURL(/\/perfil\?/);
  await waitForHydration(page);
  await page.getByLabel("Como devemos chamar você?").fill("Grace Hopper");

  // O poker não está de pé neste projeto, então o retorno falha na navegação:
  // o que importa é o destino que o reinas-id escolheu.
  const [redirected] = await Promise.all([
    page.waitForRequest((req) => req.url().startsWith(REDIRECT_URI)),
    page.getByRole("button", { name: "Continuar" }).click(),
  ]);

  const url = new URL(redirected.url());
  expect(url.searchParams.get("state")).toBe("/sp01");
  const code = url.searchParams.get("code");
  expect(code).toBeTruthy();

  // A troca funciona uma vez só.
  const first = await request.post("/api/oauth/token", {
    data: {
      code,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
    },
  });
  expect(first.ok()).toBe(true);
  const granted = (await first.json()) as {
    token: string;
    user: { name: string };
  };
  expect(granted.user.name).toBe("Grace Hopper");

  const second = await request.post("/api/oauth/token", {
    data: {
      code,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
      redirect_uri: REDIRECT_URI,
    },
  });
  expect(second.status()).toBe(400);

  // Introspecção e revogação usam o token recém-emitido.
  const introspect = await request.post("/api/sessions/introspect", {
    data: {
      token: granted.token,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    },
  });
  expect((await introspect.json()).active).toBe(true);

  await request.post("/api/sessions/revoke", {
    data: {
      token: granted.token,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    },
  });
  const afterRevoke = await request.post("/api/sessions/introspect", {
    data: {
      token: granted.token,
      client_id: CLIENT_ID,
      client_secret: CLIENT_SECRET,
    },
  });
  expect((await afterRevoke.json()).active).toBe(false);
});

test("as APIs servidor-a-servidor exigem o segredo da aplicação", async ({
  request,
}) => {
  for (const path of [
    "/api/oauth/token",
    "/api/sessions/introspect",
    "/api/sessions/revoke",
  ]) {
    const response = await request.post(path, {
      data: { client_id: CLIENT_ID, client_secret: "errado", token: "x" },
    });
    expect(response.status()).toBe(401);
  }

  const patch = await request.patch("/api/users/me", {
    data: { client_id: CLIENT_ID, client_secret: "errado", name: "x" },
  });
  expect(patch.status()).toBe(401);
});

test("logout federado encerra a sessão e volta para a aplicação", async ({
  page,
  request,
}) => {
  test.slow();
  const email = newEmail("id-logout");

  await page.goto("/login");
  await waitForHydration(page);
  await page.getByRole("textbox", { name: "Email" }).fill(email);
  await page.getByRole("button", { name: "Enviar código" }).click();
  await waitForHydration(page);
  await page
    .getByRole("textbox", { name: "Código de acesso" })
    .fill(await magicCode(request, email));
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page).toHaveURL(/\/perfil/);
  await waitForHydration(page);
  await page.getByLabel("Como devemos chamar você?").fill("Alan Turing");
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page).toHaveURL(/\/conta$/);

  // return_to de outra origem é ignorado: volta para o login do próprio reinas-id.
  await page.goto(`/logout?client_id=${CLIENT_ID}&return_to=http://evil.test/`);
  await expect(page).toHaveURL(/\/login/);
  await capture(page, "08-logout");

  await page.goto("/conta");
  await expect(page).toHaveURL(/\/login$/);
});

test("o healthcheck responde ok", async ({ request }) => {
  const response = await request.get("/api/health");
  expect(response.ok()).toBe(true);
  expect((await response.json()).status).toBe("ok");
});
