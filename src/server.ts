import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// ── Produção (Plesk / Passenger) ─────────────────────────────────────
// O app.js da raiz carrega o .env antes de subir este servidor; aqui o endereço da API vai
// para a página (window.__FICHA_CONFIG__), então trocar a API é só editar o .env e reiniciar.

const SEGURANCA: Record<string, string> = {
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "SAMEORIGIN",
  "Referrer-Policy": "strict-origin-when-cross-origin",
  // Sistema interno da loja: nada de aparecer em buscadores.
  "X-Robots-Tag": "noindex, nofollow",
};

/** VITE_API_URL do ambiente do servidor (lido a cada pedido: o .env vale após "Restart App"). */
function apiDoServidor(): string | null {
  // Lido de globalThis.process e com colchetes de propósito: o build não troca por um valor fixo
  // (e o tsconfig do app não carrega os tipos do Node).
  const processo = (globalThis as { process?: { env: Record<string, string | undefined> } })
    .process;
  const valor = processo?.env["VITE_API_URL"]?.trim();
  if (!valor) return null;
  try {
    const url = new URL(valor);
    if (url.protocol === "http:" || url.protocol === "https:")
      return url.toString().replace(/\/$/, "");
  } catch {
    // inválido: fica o endereço gravado no build
  }
  return null;
}

async function finalizar(response: Response): Promise<Response> {
  const headers = new Headers(response.headers);
  for (const [nome, valor] of Object.entries(SEGURANCA)) headers.set(nome, valor);
  const ehPagina = (headers.get("content-type") ?? "").includes("text/html");
  if (!ehPagina)
    return new Response(response.body, {
      status: response.status,
      statusText: response.statusText,
      headers,
    });

  // Página sempre conferida no servidor: depois de um deploy ninguém fica com uma versão velha
  // apontando para arquivos que o build novo apagou (tela em branco).
  headers.set("Cache-Control", "no-cache");
  let html = await response.text();
  const apiUrl = apiDoServidor();
  if (apiUrl) {
    // "<" escapado: nenhum valor do .env consegue fechar a tag <script>. Logo após <head>, antes
    // dos scripts do app.
    const config = JSON.stringify({ apiUrl }).replace(/</g, "\\u003c");
    html = html.replace(
      /<head[^>]*>/i,
      (tag) => `${tag}<script>window.__FICHA_CONFIG__=${config};</script>`,
    );
  }
  headers.delete("content-length");
  return new Response(html, { status: response.status, statusText: response.statusText, headers });
}

export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await finalizar(await normalizeCatastrophicSsrResponse(response));
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
