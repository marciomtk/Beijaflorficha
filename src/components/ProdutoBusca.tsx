// Busca no catálogo de custos importado (por descrição, código ou código de barras).

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { classeEntrada } from "@/components/base";
import { buscarCustos, type ProdutoCusto } from "@/lib/dados";
import { moedaUnitaria } from "@/lib/formato";
import { cn } from "@/lib/utils";

/** Altura máxima da lista e distância mínima até a borda da janela, em px. */
const ALTURA_MAX = 320;
const MARGEM = 8;
const AFASTAMENTO = 6;
/** Largura mínima da lista: código, descrição, unidade e custo precisam caber. */
const LARGURA_MIN = 480;

type Posicao = { estilo: CSSProperties; paraCima: boolean };

/**
 * Posição da lista em relação ao campo, em coordenadas da janela (position: fixed). Abre para
 * baixo; para cima só quando embaixo não cabe e em cima cabe mais.
 */
function posicionar(campo: DOMRect): Posicao {
  const abaixo = window.innerHeight - campo.bottom - AFASTAMENTO - MARGEM;
  const acima = campo.top - AFASTAMENTO - MARGEM;
  const paraCima = abaixo < 200 && acima > abaixo;
  const largura = Math.min(Math.max(campo.width, LARGURA_MIN), window.innerWidth - 2 * MARGEM);
  const esquerda = Math.min(Math.max(campo.left, MARGEM), window.innerWidth - largura - MARGEM);
  return {
    paraCima,
    estilo: {
      position: "fixed",
      left: esquerda,
      width: largura,
      maxHeight: Math.max(120, Math.min(ALTURA_MAX, paraCima ? acima : abaixo)),
      ...(paraCima
        ? { bottom: window.innerHeight - campo.top + AFASTAMENTO }
        : { top: campo.bottom + AFASTAMENTO }),
    },
  };
}

function useDebounce<T>(valor: T, ms: number) {
  const [v, setV] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setV(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return v;
}

export function ProdutoBusca({
  onEscolher,
  placeholder = "Buscar produto por descrição, código ou código de barras…",
  excluir = [],
  autoFocus,
  className,
}: {
  onEscolher: (p: ProdutoCusto) => void;
  placeholder?: string;
  excluir?: number[];
  autoFocus?: boolean;
  className?: string;
}) {
  const [texto, setTexto] = useState("");
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(0);
  const busca = useDebounce(texto.trim(), 250);
  const caixa = useRef<HTMLDivElement>(null);
  const lista = useRef<HTMLDivElement>(null);
  const [posicao, setPosicao] = useState<Posicao | null>(null);
  /** O item ativo mudou pelas setas (e não pelo mouse): rolar a lista até ele. */
  const pelasSetas = useRef(false);

  const { data, isFetching } = useQuery({
    queryKey: ["custos-busca", busca],
    queryFn: () => buscarCustos(busca, 1, 30),
    enabled: busca.length >= 2,
    staleTime: 60_000,
  });
  const itens = (data?.itens ?? []).filter((p) => !excluir.includes(p.codigo));

  const mostrar = aberto && busca.length >= 2;

  useEffect(() => setAtivo(0), [busca]);
  useEffect(() => {
    // A lista fica no <body> (fora da caixa): clicar nela não é clicar "fora".
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Node;
      if (caixa.current?.contains(alvo) || lista.current?.contains(alvo)) return;
      setAberto(false);
    };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

  // A lista é desenhada no <body> com posição fixa: assim não é cortada pelo card (overflow-hidden)
  // nem pela tabela. Acompanha rolagem (de qualquer contêiner, por isso a captura) e redimensionamento.
  useLayoutEffect(() => {
    if (!mostrar) return;
    const medir = () => {
      if (caixa.current) setPosicao(posicionar(caixa.current.getBoundingClientRect()));
    };
    medir();
    window.addEventListener("resize", medir);
    window.addEventListener("scroll", medir, true);
    return () => {
      window.removeEventListener("resize", medir);
      window.removeEventListener("scroll", medir, true);
    };
  }, [mostrar]);

  // Item escolhido pelas setas sempre visível na lista (pelo mouse não: a lista não deve se mexer).
  useEffect(() => {
    if (!pelasSetas.current) return;
    pelasSetas.current = false;
    lista.current
      ?.querySelector<HTMLElement>(`[data-indice="${ativo}"]`)
      ?.scrollIntoView({ block: "nearest" });
  }, [ativo]);

  const escolher = (p: ProdutoCusto) => {
    onEscolher(p);
    setTexto("");
    setAberto(false);
  };

  return (
    <div ref={caixa} className={cn("relative", className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-muted"
        aria-hidden="true"
      />
      <input
        className={cn(classeEntrada, "pl-9")}
        role="combobox"
        aria-expanded={mostrar}
        aria-autocomplete="list"
        value={texto}
        placeholder={placeholder}
        autoFocus={autoFocus}
        onChange={(e) => {
          setTexto(e.target.value);
          setAberto(true);
        }}
        onFocus={() => setAberto(true)}
        onKeyDown={(e) => {
          if (e.key === "ArrowDown") {
            e.preventDefault();
            pelasSetas.current = true;
            setAtivo((a) => Math.min(a + 1, itens.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            pelasSetas.current = true;
            setAtivo((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            const p = itens[ativo];
            if (p) escolher(p);
          } else if (e.key === "Escape") setAberto(false);
        }}
      />
      {mostrar &&
        posicao &&
        createPortal(
          <div
            ref={lista}
            style={posicao.estilo}
            className={cn(
              "z-50 overflow-auto rounded-lg border border-[#e6e9f5] bg-white p-1 shadow-[0_18px_40px_-14px_rgba(16,28,69,0.28)] animate-in fade-in-0 zoom-in-95 duration-150",
              posicao.paraCima ? "slide-in-from-bottom-1" : "slide-in-from-top-1",
            )}
          >
            {isFetching && !data && (
              <div className="px-3 py-2 text-ui text-brand-muted">Buscando…</div>
            )}
            {data && itens.length === 0 && (
              <div className="px-3 py-2 text-ui text-brand-muted">
                Nada encontrado no catálogo de custos.
              </div>
            )}
            {itens.map((p, i) => (
              <button
                key={p.codigo}
                type="button"
                data-indice={i}
                onMouseEnter={() => setAtivo(i)}
                onClick={() => escolher(p)}
                className={cn(
                  "grid w-full grid-cols-[64px_1fr_44px_96px] items-center gap-2 rounded-md px-2.5 py-2 text-left text-ui",
                  i === ativo ? "bg-[#f1f3fd]" : "",
                )}
              >
                <span className="text-brand-muted tabular-nums">{p.codigo}</span>
                <span className="truncate font-medium text-brand-ink" title={p.descricao}>
                  {p.descricao}
                </span>
                <span className="text-meta text-brand-muted">{p.unidade}</span>
                <span
                  className={cn(
                    "text-right tabular-nums",
                    p.custo === 0 ? "font-medium text-destructive" : "text-brand-ink",
                  )}
                >
                  {moedaUnitaria(p.custo)}
                </span>
              </button>
            ))}
            {data && data.total > itens.length && (
              <div className="mt-1 border-t border-[#eceef6] px-2.5 pt-1.5 pb-1 text-meta text-brand-subtle">
                {data.total} resultados · refine a busca para ver outros
              </div>
            )}
          </div>,
          document.body,
        )}
    </div>
  );
}
