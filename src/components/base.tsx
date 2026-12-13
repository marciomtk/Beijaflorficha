// Peças visuais no estilo do alterfiscal: seções com rótulo técnico, campos retos em fonte mono,
// botões em caixa alta. Tudo em Tailwind puro (os componentes de src/components/ui ficam à mão).

import { useEffect, useState, type ReactNode } from "react";
import { lerNumero, paraCampo } from "@/lib/formato";
import { cn } from "@/lib/utils";

export function Secao({
  rotulo,
  direita,
  children,
  className,
  destaque,
}: {
  rotulo: ReactNode;
  direita?: ReactNode;
  children: ReactNode;
  className?: string;
  destaque?: boolean;
}) {
  return (
    <section
      className={cn("border bg-card", destaque ? "border-primary/60" : "border-border", className)}
    >
      <div className="flex min-h-9 items-center justify-between gap-4 border-b border-border px-5 py-2">
        <span className={cn("label-tech", destaque && "text-primary")}>{rotulo}</span>
        {direita}
      </div>
      {children}
    </section>
  );
}

export function Titulo({
  rotulo,
  titulo,
  descricao,
  acoes,
}: {
  rotulo: string;
  titulo: string;
  descricao?: ReactNode;
  acoes?: ReactNode;
}) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
      <div>
        <span className="label-tech">{rotulo}</span>
        <h2 className="mt-1 font-mono text-lg font-bold tracking-[0.15em]">{titulo}</h2>
        {descricao && <p className="text-sm text-muted-foreground">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-3">{acoes}</div>}
    </div>
  );
}

export function Campo({
  rotulo,
  children,
  className,
  dica,
}: {
  rotulo: ReactNode;
  children: ReactNode;
  className?: string;
  dica?: ReactNode;
}) {
  return (
    <label className={cn("block", className)}>
      <span className="label-tech mb-1.5 block">{rotulo}</span>
      {children}
      {dica && (
        <span className="mt-1 block font-mono text-[10.5px] text-muted-foreground">{dica}</span>
      )}
    </label>
  );
}

/**
 * Campo numérico pt-BR: guarda o texto enquanto se digita (para não engolir a vírgula) e avisa o
 * número lido. Vazio → null.
 */
export function NumeroInput({
  valor,
  onChange,
  casas = 4,
  className,
  placeholder,
  sufixo,
  autoFocus,
  disabled,
  ariaLabel,
}: {
  valor: number | null;
  onChange: (v: number | null) => void;
  casas?: number;
  className?: string;
  placeholder?: string;
  sufixo?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
}) {
  const [texto, setTexto] = useState(paraCampo(valor, casas));
  // Valor mudou por fora (ex.: "restaurar padrão"): reescreve o texto.
  useEffect(() => {
    if (lerNumero(texto) !== valor) setTexto(paraCampo(valor, casas));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor, casas]);

  return (
    <div className={cn("relative", className)}>
      <input
        className={cn(
          "field-tech w-full text-right tabular-nums disabled:opacity-50",
          sufixo && "pr-7",
        )}
        inputMode="decimal"
        value={texto}
        placeholder={placeholder}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,-]/g, "");
          setTexto(t);
          onChange(lerNumero(t));
        }}
        onBlur={() => setTexto(paraCampo(lerNumero(texto), casas))}
      />
      {sufixo && (
        <span className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 font-mono text-[11px] text-muted-foreground">
          {sufixo}
        </span>
      )}
    </div>
  );
}

export function Indicador({
  rotulo,
  valor,
  detalhe,
  tom = "normal",
  grande,
}: {
  rotulo: string;
  valor: ReactNode;
  detalhe?: ReactNode;
  tom?: "normal" | "bom" | "ruim" | "marca" | "apagado";
  grande?: boolean;
}) {
  const cor = {
    normal: "text-foreground",
    bom: "text-accent",
    ruim: "text-destructive",
    marca: "text-primary",
    apagado: "text-muted-foreground",
  }[tom];
  return (
    <div className="px-4 py-3">
      <div className={cn("font-mono font-bold tabular-nums", grande ? "text-2xl" : "text-lg", cor)}>
        {valor}
      </div>
      <div className="label-tech mt-0.5">{rotulo}</div>
      {detalhe && <div className="mt-1 font-mono text-[11px] text-muted-foreground">{detalhe}</div>}
    </div>
  );
}

const BOTAO = {
  primario:
    "bg-primary text-primary-foreground hover:brightness-110 disabled:opacity-40 disabled:hover:brightness-100",
  contorno:
    "border border-primary text-primary hover:bg-primary hover:text-primary-foreground disabled:opacity-40",
  acento:
    "border border-accent text-accent hover:bg-accent hover:text-accent-foreground disabled:opacity-40",
  perigo:
    "border border-destructive/60 text-destructive hover:bg-destructive hover:text-destructive-foreground disabled:opacity-40",
  fantasma: "text-muted-foreground hover:text-foreground disabled:opacity-40",
} as const;

export const classeBotao = (tipo: keyof typeof BOTAO = "primario", className?: string) =>
  cn(
    "inline-flex h-8 items-center justify-center gap-1.5 px-3.5 font-mono text-xs font-bold tracking-wider transition",
    BOTAO[tipo],
    className,
  );

export function Mensagem({
  tipo,
  children,
}: {
  tipo: "erro" | "ok" | "aviso";
  children: ReactNode;
}) {
  const estilo = {
    erro: "border-destructive/50 bg-destructive/5 text-destructive",
    ok: "border-accent/50 bg-accent/5 text-accent",
    aviso: "border-[#d99a2b]/60 bg-[#d99a2b]/8 text-[#a36b00] dark:text-[#f0b44c]",
  }[tipo];
  const prefixo = { erro: "ERRO · ", ok: "✓ ", aviso: "ATENÇÃO · " }[tipo];
  return (
    <div className={cn("border px-3 py-2 font-mono text-xs", estilo)}>
      {prefixo}
      {children}
    </div>
  );
}

export function Vazio({ children }: { children: ReactNode }) {
  return (
    <div className="border border-dashed border-border px-5 py-8 text-center font-mono text-xs text-muted-foreground">
      {children}
    </div>
  );
}

export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return (
    <div className="flex items-center gap-2 px-5 py-6 font-mono text-xs text-muted-foreground">
      <span className="h-1.5 w-1.5 animate-blink rounded-full bg-accent" /> {texto}
    </div>
  );
}

/** Cor do texto de uma variação: `bomSeAlta` diz se subir é bom (rendimento) ou ruim (custo). */
export function tomVariacao(v: number | null, bomSeAlta: boolean): "bom" | "ruim" | "apagado" {
  if (v === null || Math.abs(v) < 0.05) return "apagado";
  return v > 0 === bomSeAlta ? "bom" : "ruim";
}

export const corTom = {
  bom: "text-accent",
  ruim: "text-destructive",
  apagado: "text-muted-foreground",
} as const;
