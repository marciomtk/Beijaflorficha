// Busca no catálogo de custos importado (por descrição, código ou código de barras).

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { classeEntrada } from "@/components/base";
import { buscarCustos, type ProdutoCusto } from "@/lib/dados";
import { moedaUnitaria } from "@/lib/formato";
import { cn } from "@/lib/utils";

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

  const { data, isFetching } = useQuery({
    queryKey: ["custos-busca", busca],
    queryFn: () => buscarCustos(busca, 1, 30),
    enabled: busca.length >= 2,
    staleTime: 60_000,
  });
  const itens = (data?.itens ?? []).filter((p) => !excluir.includes(p.codigo));

  useEffect(() => setAtivo(0), [busca]);
  useEffect(() => {
    const fora = (e: MouseEvent) => {
      if (caixa.current && !caixa.current.contains(e.target as Node)) setAberto(false);
    };
    document.addEventListener("mousedown", fora);
    return () => document.removeEventListener("mousedown", fora);
  }, []);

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
        aria-expanded={aberto && busca.length >= 2}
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
            setAtivo((a) => Math.min(a + 1, itens.length - 1));
          } else if (e.key === "ArrowUp") {
            e.preventDefault();
            setAtivo((a) => Math.max(a - 1, 0));
          } else if (e.key === "Enter") {
            e.preventDefault();
            const p = itens[ativo];
            if (p) escolher(p);
          } else if (e.key === "Escape") setAberto(false);
        }}
      />
      {aberto && busca.length >= 2 && (
        <div className="absolute top-full right-0 left-0 z-30 mt-1.5 max-h-80 overflow-auto rounded-lg border border-[#e6e9f5] bg-white p-1 shadow-[0_18px_40px_-14px_rgba(16,28,69,0.28)] animate-in fade-in-0 zoom-in-95 slide-in-from-top-1 duration-150">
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
              onMouseEnter={() => setAtivo(i)}
              onClick={() => escolher(p)}
              className={cn(
                "grid w-full grid-cols-[64px_1fr_44px_96px] items-center gap-2 rounded-md px-2.5 py-2 text-left text-ui",
                i === ativo ? "bg-[#f1f3fd]" : "",
              )}
            >
              <span className="text-brand-muted tabular-nums">{p.codigo}</span>
              <span className="truncate font-medium text-brand-ink">{p.descricao}</span>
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
        </div>
      )}
    </div>
  );
}
