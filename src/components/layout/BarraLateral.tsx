import type { ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import {
  ClipboardList,
  Factory,
  FileSpreadsheet,
  Plus,
  Receipt,
  RefreshCw,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";
import { Logo, Simbolo } from "@/components/marca";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { useSessaoFicha } from "@/lib/dados";
import { dataHora, numero } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Item = {
  to: "/" | "/producoes" | "/custos" | "/parametros";
  rotulo: string;
  icone: LucideIcon;
  ativo: (caminho: string) => boolean;
};

const NAVEGACAO: Item[] = [
  {
    to: "/",
    rotulo: "Fichas técnicas",
    icone: ClipboardList,
    ativo: (c) => c === "/" || c.startsWith("/fichas"),
  },
  {
    to: "/producoes",
    rotulo: "Produções",
    icone: Factory,
    ativo: (c) => c.startsWith("/producoes") && c !== "/producoes/nova",
  },
  { to: "/custos", rotulo: "Custos do ERP", icone: Receipt, ativo: (c) => c.startsWith("/custos") },
  {
    to: "/parametros",
    rotulo: "Parâmetros de preço",
    icone: SlidersHorizontal,
    ativo: (c) => c.startsWith("/parametros"),
  },
];

/** No modo recolhido, o rótulo do item aparece como dica à direita. */
function Dica({
  rotulo,
  ligada,
  children,
}: {
  rotulo: string;
  ligada: boolean;
  children: ReactNode;
}) {
  if (!ligada) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>{children}</TooltipTrigger>
      <TooltipContent side="right">{rotulo}</TooltipContent>
    </Tooltip>
  );
}

const ITEM_ATIVO =
  "bg-[linear-gradient(90deg,#5a3fe6_0%,#6a4cf0_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)]";
const ITEM_INATIVO = "text-[#dbe1fb] hover:bg-white/6 hover:text-white";

function CartaoCustos({ recolhida, aoNavegar }: { recolhida: boolean; aoNavegar?: () => void }) {
  const sessao = useSessaoFicha();
  const ultima = sessao.data?.ultimaImportacao ?? null;
  const total = sessao.data?.produtosComCusto ?? 0;
  const situacao = sessao.isLoading
    ? "Carregando…"
    : ultima
      ? `Atualizado em ${ultima.emitidoEm ?? dataHora(ultima.createdAt)}`
      : "Ainda não importados";

  if (recolhida) {
    return (
      <Dica rotulo={`Custos do ERP · ${situacao}`} ligada>
        <Link
          to="/custos"
          onClick={aoNavegar}
          aria-label="Custos do ERP"
          className="focus-ring relative mx-auto grid size-10 place-items-center rounded-lg bg-[linear-gradient(90deg,#5a3fe6_0%,#6a4cf0_100%)] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-[filter] hover:brightness-110"
        >
          <RefreshCw className="size-4" />
          <span
            className={cn(
              "absolute -top-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-[#101b48]",
              ultima ? "bg-[#4ade80]" : "bg-[#fbbf24]",
            )}
          />
        </Link>
      </Dica>
    );
  }

  return (
    <>
      <div className="flex items-center gap-3 px-1">
        <span className="relative grid size-11 shrink-0 place-items-center rounded-full bg-gradient-badge text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] ring-1 ring-white/10">
          <FileSpreadsheet className="size-5" strokeWidth={1.9} />
          <span
            className={cn(
              "absolute top-0 right-0 size-3 rounded-full ring-2 ring-[#101b48]",
              ultima ? "bg-[#4ade80]" : "bg-[#fbbf24]",
            )}
          />
        </span>
        <div className="min-w-0">
          <p className="text-meta text-[#c9d1f2]">Custos do ERP</p>
          <p className="text-ui font-semibold whitespace-nowrap text-white">
            {ultima ? `${numero(total)} produtos` : "Sem custos"}
          </p>
          <p className="truncate text-micro text-[#aeb6db]">{situacao}</p>
        </div>
      </div>
      <Link
        to="/custos"
        onClick={aoNavegar}
        className="focus-ring mt-3 flex h-control w-full items-center justify-center gap-2 rounded-lg bg-[linear-gradient(90deg,#5a3fe6_0%,#6a4cf0_100%)] text-ui font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.14)] transition-[filter] hover:brightness-110"
      >
        <RefreshCw className="size-4" />
        Atualizar custos
      </Link>
    </>
  );
}

export function BarraLateral({
  className,
  recolhida = false,
  aoNavegar,
}: {
  className?: string;
  /** Só ícones, com o nome em dica */
  recolhida?: boolean;
  /** Chamado ao navegar (fecha o menu no celular) */
  aoNavegar?: () => void;
}) {
  const caminho = useRouterState({ select: (s) => s.location.pathname });

  return (
    <div
      className={cn(
        "relative isolate h-full overflow-hidden bg-[linear-gradient(180deg,#141f52_0%,#101b48_55%,#0e1843_100%)] text-white",
        className,
      )}
    >
      <ScrollArea
        tone="dark"
        className="h-full"
        viewportClassName="[&>div]:flex! [&>div]:min-h-full [&>div]:flex-col"
      >
        {/* Marca */}
        <div
          className={cn("shrink-0 pt-5 pb-4", recolhida ? "grid place-items-center px-2" : "px-5")}
        >
          <Dica rotulo="Ficha Técnica · Fichas" ligada={recolhida}>
            <Link to="/" onClick={aoNavegar} className="focus-ring inline-flex rounded-lg">
              {recolhida ? (
                <Simbolo className="w-10" titulo="Ficha Técnica" />
              ) : (
                <Logo tom="escuro" monocromatico subtitulo />
              )}
            </Link>
          </Dica>
        </div>

        <div className={cn("flex-1 pb-3", recolhida ? "px-2" : "px-3")}>
          <nav aria-label="Navegação principal">
            <ul className="space-y-0.5">
              {NAVEGACAO.map((item) => {
                const ativo = item.ativo(caminho);
                const Icone = item.icone;
                return (
                  <li key={item.to}>
                    <Dica rotulo={item.rotulo} ligada={recolhida}>
                      <Link
                        to={item.to}
                        onClick={aoNavegar}
                        aria-current={ativo ? "page" : undefined}
                        aria-label={recolhida ? item.rotulo : undefined}
                        className={cn(
                          "focus-ring flex items-center rounded-lg text-ui font-medium transition-colors",
                          recolhida
                            ? "mx-auto size-10 justify-center"
                            : "h-9 gap-2.5 px-3 whitespace-nowrap",
                          ativo ? ITEM_ATIVO : ITEM_INATIVO,
                        )}
                      >
                        <Icone
                          className="size-[1.125rem] shrink-0"
                          strokeWidth={ativo ? 2.2 : 1.9}
                        />
                        {!recolhida && <span className="truncate">{item.rotulo}</span>}
                      </Link>
                    </Dica>
                  </li>
                );
              })}
            </ul>
          </nav>

          <div className="mx-1 my-3 h-px bg-white/10" />

          {!recolhida && (
            <h2 className="px-3 pb-1 text-meta font-semibold text-[#aeb6db]">Atalhos</h2>
          )}
          <ul className="space-y-0.5" aria-label="Atalhos">
            <li>
              <Dica rotulo="Nova ficha" ligada={recolhida}>
                <Link
                  to="/fichas/$id"
                  params={{ id: "nova" }}
                  onClick={aoNavegar}
                  aria-label={recolhida ? "Nova ficha" : undefined}
                  className={cn(
                    "focus-ring relative flex items-center rounded-md text-ui transition-colors",
                    recolhida
                      ? "mx-auto size-10 justify-center rounded-lg border border-dashed border-white/20"
                      : "h-8 gap-2.5 px-2.5 whitespace-nowrap",
                    caminho === "/fichas/nova"
                      ? "bg-white/10 font-medium text-white"
                      : "text-[#dbe1fb] hover:bg-white/6 hover:text-white",
                  )}
                >
                  <span className="grid size-5 place-items-center rounded-[5px] bg-[#2f6ff5] text-white">
                    <Plus className="size-3.5" strokeWidth={2.4} />
                  </span>
                  {!recolhida && <span className="truncate">Nova ficha</span>}
                </Link>
              </Dica>
            </li>
            <li>
              <Dica rotulo="Registrar produção" ligada={recolhida}>
                <Link
                  to="/producoes/nova"
                  onClick={aoNavegar}
                  aria-label={recolhida ? "Registrar produção" : undefined}
                  className={cn(
                    "focus-ring relative flex items-center rounded-md text-ui transition-colors",
                    recolhida
                      ? "mx-auto size-10 justify-center rounded-lg border border-dashed border-white/20"
                      : "h-8 gap-2.5 px-2.5 whitespace-nowrap",
                    caminho === "/producoes/nova"
                      ? "bg-white/10 font-medium text-white"
                      : "text-[#dbe1fb] hover:bg-white/6 hover:text-white",
                  )}
                >
                  <span className="grid size-5 place-items-center rounded-[5px] bg-[#16a34a] text-white">
                    <Factory className="size-3" strokeWidth={2.4} />
                  </span>
                  {!recolhida && <span className="truncate">Registrar produção</span>}
                </Link>
              </Dica>
            </li>
          </ul>
        </div>

        {/* Situação dos custos importados do ERP */}
        <div className={cn("relative shrink-0 pb-4", recolhida ? "px-2" : "px-3")}>
          <div className="mx-1 mb-3 h-px bg-white/10" />
          <CartaoCustos recolhida={recolhida} {...(aoNavegar ? { aoNavegar } : {})} />
        </div>
      </ScrollArea>

      {/* Onda decorativa no rodapé */}
      {!recolhida && (
        <svg
          className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-24 w-full short:hidden"
          viewBox="0 0 280 110"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0 60 C 70 20, 150 95, 280 40 L280 110 L0 110 Z"
            fill="#ffffff"
            fillOpacity="0.035"
          />
          <path
            d="M0 85 C 90 55, 170 110, 280 75 L280 110 L0 110 Z"
            fill="#ffffff"
            fillOpacity="0.03"
          />
        </svg>
      )}
    </div>
  );
}
