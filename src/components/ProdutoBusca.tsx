// Busca no catálogo de custos importado (por descrição, código ou código de barras).

import { useQuery } from "@tanstack/react-query";
import { Search } from "lucide-react";
import { useEffect, useRef, useState } from "react";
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
        size={13}
        className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-muted-foreground"
      />
      <input
        className="field-tech w-full pl-8"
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
        <div className="absolute left-0 right-0 top-full z-30 mt-1 max-h-80 overflow-auto border border-border bg-popover shadow-lg">
          {isFetching && !data && (
            <div className="px-3 py-2 font-mono text-xs text-muted-foreground">Buscando…</div>
          )}
          {data && itens.length === 0 && (
            <div className="px-3 py-2 font-mono text-xs text-muted-foreground">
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
                "grid w-full grid-cols-[64px_1fr_44px_88px] items-center gap-2 px-3 py-1.5 text-left font-mono text-xs",
                i === ativo ? "bg-primary/10" : "hover:bg-sunken",
              )}
            >
              <span className="text-primary/80">{p.codigo}</span>
              <span className="truncate">{p.descricao}</span>
              <span className="text-muted-foreground">{p.unidade}</span>
              <span className={cn("text-right tabular-nums", p.custo === 0 && "text-destructive")}>
                {moedaUnitaria(p.custo)}
              </span>
            </button>
          ))}
          {data && data.total > itens.length && (
            <div className="border-t border-border px-3 py-1.5 font-mono text-[10.5px] text-muted-foreground">
              {data.total} resultados · refine a busca para ver outros
            </div>
          )}
        </div>
      )}
    </div>
  );
}
