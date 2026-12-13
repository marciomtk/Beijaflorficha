import {
  Link,
  Outlet,
  createFileRoute,
  redirect,
  useNavigate,
  useRouter,
} from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { LogOut, Moon, Sun } from "lucide-react";
import { definirAoExpirar, lerSessao, limparSessao } from "@/lib/api";
import { useSessaoFicha } from "@/lib/dados";
import { dataHora } from "@/lib/formato";
import { useTema } from "@/lib/tema";

// Layout das telas logadas. A sessão (token do BFStore) fica no navegador, então estas rotas
// rodam só no cliente.
export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: () => {
    if (!lerSessao()) throw redirect({ to: "/login" });
  },
  component: Layout,
});

const ABAS = [
  { to: "/", rotulo: "FICHAS", exato: true },
  { to: "/producoes", rotulo: "PRODUÇÕES", exato: false },
  { to: "/custos", rotulo: "CUSTOS DO ERP", exato: false },
  { to: "/parametros", rotulo: "PARÂMETROS DE PREÇO", exato: false },
] as const;

function Layout() {
  const navigate = useNavigate();
  const router = useRouter();
  const qc = useQueryClient();
  const { tema, alternar } = useTema();
  const sessao = useSessaoFicha();
  const local = lerSessao();

  const sair = async () => {
    limparSessao();
    qc.clear();
    await navigate({ to: "/login" });
  };

  // Token vencido em qualquer chamada: volta para o login.
  useEffect(() => {
    definirAoExpirar(() => {
      qc.clear();
      void router.navigate({ to: "/login" });
    });
    return () => definirAoExpirar(() => {});
  }, [qc, router]);

  const ultima = sessao.data?.ultimaImportacao;

  return (
    <div className="min-h-screen text-foreground">
      <header className="bg-brand text-brand-foreground">
        <div className="mx-auto flex max-w-[1400px] items-end justify-between gap-6 px-8 pt-5">
          <div className="pb-4">
            <h1 className="font-mono text-xl font-bold tracking-[0.2em] text-white">
              FICHA TÉCNICA
            </h1>
            <p className="mt-1 text-sm text-brand-foreground/70">
              {sessao.data?.empresa.nome ?? local?.empresa?.nome ?? "Loja"} · produção e formação de
              preço
            </p>
          </div>
          <div className="flex items-center gap-4 pb-4">
            <div
              className="flex items-center gap-2 border border-white/15 bg-white/5 px-3 py-1.5 font-mono text-xs"
              title={ultima ? `Importado de ${ultima.arquivoNome}` : undefined}
            >
              <span
                className={`h-2 w-2 rounded-full ${ultima ? "bg-[#3fcf8e]" : "bg-[#f0b44c] animate-blink"}`}
              />
              {ultima
                ? `Custos de ${ultima.emitidoEm ?? dataHora(ultima.createdAt)}`
                : "Custos não importados"}
            </div>
            <button
              onClick={alternar}
              className="flex items-center gap-1.5 font-mono text-xs text-brand-foreground/70 hover:text-white"
              title={tema === "escuro" ? "Usar tema claro" : "Usar tema escuro"}
            >
              {tema === "escuro" ? <Sun size={13} /> : <Moon size={13} />}
              {tema === "escuro" ? "CLARO" : "ESCURO"}
            </button>
            <button
              onClick={sair}
              className="flex items-center gap-1.5 font-mono text-xs text-brand-foreground/70 hover:text-white"
              title={local ? `Sair (${local.usuario.username})` : "Sair"}
            >
              <LogOut size={13} /> SAIR
            </button>
          </div>
        </div>
        <nav className="mx-auto flex max-w-[1400px] gap-1 px-8">
          {ABAS.map((a) => (
            <Link
              key={a.to}
              to={a.to}
              activeOptions={{ exact: a.exato }}
              className="border-b-2 border-transparent px-3 py-2 font-mono text-[11px] font-bold tracking-[0.14em] text-brand-foreground/60 transition hover:text-white"
              activeProps={{ className: "!border-[#3fcf8e] !text-white" }}
            >
              {a.rotulo}
            </Link>
          ))}
        </nav>
      </header>

      <main className="mx-auto max-w-[1400px] px-8 py-8">
        <Outlet />
      </main>
    </div>
  );
}
