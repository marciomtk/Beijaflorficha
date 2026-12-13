// Cliente da API do BFStore (bjapi). O login é o do painel da loja; o token JWT vai no header
// Authorization (nunca em cookie) e fica no sessionStorage — ou no localStorage com
// "manter conectado". Toda a regra de acesso ao ERP fica na bjapi: este app nunca vê a senha do ERP.

declare global {
  interface Window {
    /** Posto na página pelo servidor de produção (lê o .env ao subir): troca a API sem novo build. */
    __FICHA_CONFIG__?: { apiUrl?: string };
  }
}

// Prioridade: o endereço posto pelo servidor (.env do Plesk) > o gravado no build (.env.production).
export const API_URL = (
  (typeof window !== "undefined" ? window.__FICHA_CONFIG__?.apiUrl : undefined) ??
  (import.meta.env["VITE_API_URL"] as string | undefined) ??
  "http://localhost:3006/api"
).replace(/\/$/, "");

const CHAVE = "beijaflorficha.sessao";

export type Sessao = {
  token: string;
  usuario: { id: string; username: string; role: string; empresaId: string | null };
  empresa: { id: string; slug: string; nome: string } | null;
};

export class ErroApi extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function lerSessao(): Sessao | null {
  if (typeof window === "undefined") return null;
  try {
    const bruto = sessionStorage.getItem(CHAVE) ?? localStorage.getItem(CHAVE);
    return bruto ? (JSON.parse(bruto) as Sessao) : null;
  } catch {
    return null;
  }
}

export function guardarSessao(sessao: Sessao, manterConectado: boolean) {
  limparSessao();
  (manterConectado ? localStorage : sessionStorage).setItem(CHAVE, JSON.stringify(sessao));
}

export function limparSessao() {
  try {
    sessionStorage.removeItem(CHAVE);
    localStorage.removeItem(CHAVE);
  } catch {
    /* sem storage */
  }
}

// Chamado quando a bjapi devolve 401 (token vencido): a tela volta para o login.
let aoExpirar: (() => void) | null = null;
export const definirAoExpirar = (fn: () => void) => {
  aoExpirar = fn;
};

type Opcoes = { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown; semToken?: boolean };

const lerJson = (texto: string): unknown => {
  try {
    return texto ? JSON.parse(texto) : null;
  } catch {
    return null; // corpo não-JSON
  }
};

// Faz a chamada e transforma resposta de erro em ErroApi; devolve a resposta ainda não lida.
async function requisitar(caminho: string, opcoes: Opcoes): Promise<Response> {
  const sessao = lerSessao();
  let res: Response;
  try {
    res = await fetch(`${API_URL}${caminho}`, {
      method: opcoes.method ?? "GET",
      headers: {
        ...(opcoes.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(!opcoes.semToken && sessao ? { Authorization: `Bearer ${sessao.token}` } : {}),
      },
      ...(opcoes.body !== undefined ? { body: JSON.stringify(opcoes.body) } : {}),
    });
  } catch {
    throw new ErroApi(`Não foi possível falar com a API do BFStore (${API_URL}).`, 0);
  }
  if (res.ok) return res;

  const corpo = (lerJson(await res.text()) ?? {}) as {
    message?: string;
    issues?: { path: string; message: string }[];
  };
  let msg = corpo.message ?? `Erro ${res.status} na API do BFStore.`;
  if (corpo.issues?.length) msg += ` ${corpo.issues.map((i) => i.message).join(" · ")}`;
  if (res.status === 401 && !opcoes.semToken) {
    limparSessao();
    aoExpirar?.();
  }
  throw new ErroApi(msg, res.status);
}

export async function api<T>(caminho: string, opcoes: Opcoes = {}): Promise<T> {
  const res = await requisitar(caminho, opcoes);
  if (res.status === 204) return undefined as T;
  return lerJson(await res.text()) as T;
}

// Resposta binária (ex.: o relatório baixado do ERP).
export async function apiArquivo(caminho: string): Promise<Blob> {
  return (await requisitar(caminho, {})).blob();
}

export async function entrar(usuario: string, senha: string, manterConectado: boolean) {
  const r = await api<Sessao>("/auth/login", {
    method: "POST",
    body: { escopo: "ficha", usuario, senha },
    semToken: true,
  });
  guardarSessao(r, manterConectado);
  return r;
}

export const mensagemDeErro = (e: unknown) => (e instanceof Error ? e.message : String(e));
