// Peças visuais das telas, no padrão do HubDrive (docs-sevcont): cartões brancos arredondados,
// títulos em azul-marinho, texto de 13px em Google Sans e números alinhados (tabular-nums).

import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  CircleAlert,
  CircleCheck,
  Inbox,
  LoaderCircle,
  Search,
  TriangleAlert,
  X,
  type LucideIcon,
} from "lucide-react";
import { buttonVariants } from "@/components/ui/button";
import { arredondar, lerNumero, paraCampo } from "@/lib/formato";
import { cn } from "@/lib/utils";

/** Cartão de conteúdo com cabeçalho (título, descrição e ações à direita). */
export function Secao({
  rotulo,
  descricao,
  icone: Icone,
  direita,
  children,
  className,
  destaque,
}: {
  rotulo: ReactNode;
  descricao?: ReactNode;
  icone?: LucideIcon;
  direita?: ReactNode;
  children: ReactNode;
  className?: string;
  destaque?: boolean;
}) {
  return (
    <section
      className={cn(
        "overflow-hidden rounded-xl border bg-white shadow-[0_1px_2px_rgba(16,28,69,0.04)]",
        destaque ? "border-[#c9d6ff] shadow-[0_1px_3px_rgba(29,78,216,0.08)]" : "border-[#e6e9f4]",
        className,
      )}
    >
      <div
        className={cn(
          "flex min-h-14 flex-wrap items-center justify-between gap-x-4 gap-y-2 border-b px-5 py-3",
          destaque ? "border-[#dfe6ff] bg-[#f5f8ff]" : "border-[#eef0f7]",
        )}
      >
        <div className="flex min-w-0 items-center gap-3">
          {Icone && (
            <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-[#eef2ff] text-brand-blue">
              <Icone className="size-4" strokeWidth={1.9} aria-hidden="true" />
            </span>
          )}
          <div className="min-w-0">
            <h2 className="truncate text-title-sm font-semibold text-brand-navy">{rotulo}</h2>
            {descricao && <p className="text-meta text-brand-subtle">{descricao}</p>}
          </div>
        </div>
        {direita}
      </div>
      {children}
    </section>
  );
}

/** Cabeçalho da página: título, descrição e as ações principais à direita. */
export function Titulo({
  titulo,
  descricao,
  acoes,
  antes,
}: {
  titulo: ReactNode;
  descricao?: ReactNode;
  acoes?: ReactNode;
  /** Acima do título (ex.: link de voltar) */
  antes?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        {antes}
        <h1 className="text-title-lg font-semibold tracking-[-0.01em] text-brand-navy">{titulo}</h1>
        {descricao && <p className="mt-0.5 max-w-3xl text-ui text-brand-subtle">{descricao}</p>}
      </div>
      {acoes && <div className="flex flex-wrap items-center gap-2">{acoes}</div>}
    </header>
  );
}

/** Classe dos campos de digitação (input, select, textarea), igual ao Input da UI. */
export const classeCampo = cn(
  "w-full min-w-0 rounded-md border border-[#d3d9ea] bg-white px-3 text-ui text-brand-ink shadow-[0_1px_2px_0_rgba(16,28,69,0.05)] transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-[#6b7594] disabled:cursor-not-allowed disabled:bg-[#f7f8fc] disabled:opacity-70",
  "hover:border-[#bcc4dc] focus:border-brand-blue focus:shadow-[inset_0_0_0_1px_var(--color-brand-blue)]",
);
export const classeEntrada = cn(classeCampo, "h-control");
export const classeTextoLongo = cn(classeCampo, "py-2 leading-relaxed");

/** Campo de busca (fundo cinza-lavanda que fica branco ao focar), com botão de limpar. */
export function Busca({
  valor,
  aoMudar,
  placeholder,
  className,
}: {
  valor: string;
  aoMudar: (v: string) => void;
  placeholder: string;
  className?: string;
}) {
  return (
    <div role="search" className={cn("relative", className)}>
      <Search
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-brand-muted"
        aria-hidden="true"
      />
      <input
        type="search"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        onKeyDown={(e) => e.key === "Escape" && aoMudar("")}
        placeholder={placeholder}
        aria-label={placeholder}
        className="h-control w-full rounded-lg border border-transparent bg-[#f1f3f9] pr-9 pl-9 text-ui font-medium text-brand-ink transition-[background-color,border-color,box-shadow] outline-none placeholder:font-normal placeholder:text-brand-subtle hover:bg-[#eceff7] focus:border-brand-blue focus:bg-white focus:shadow-[inset_0_0_0_1px_var(--color-brand-blue)] [&::-webkit-search-cancel-button]:hidden"
      />
      {valor && (
        <button
          type="button"
          onClick={() => aoMudar("")}
          className="focus-ring absolute top-1/2 right-1.5 grid size-6 -translate-y-1/2 place-items-center rounded-md text-brand-muted hover:bg-[#e6e9f4] hover:text-brand-ink"
          aria-label="Limpar busca"
        >
          <X className="size-3.5" />
        </button>
      )}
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
      <span className="mb-1.5 block text-meta font-semibold text-brand-ink">{rotulo}</span>
      {children}
      {dica && <span className="mt-1 block text-meta text-brand-subtle">{dica}</span>}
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
  compacto,
  fixo,
}: {
  valor: number | null;
  onChange: (v: number | null) => void;
  /** Máximo de casas decimais; ao sair do campo, o que foi digitado é arredondado a elas */
  casas?: number;
  className?: string;
  placeholder?: string;
  sufixo?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  ariaLabel?: string;
  /** Altura menor, para campos dentro de tabelas */
  compacto?: boolean;
  /** Mostra sempre todas as `casas` (1 → "1,000" com casas=3) */
  fixo?: boolean;
}) {
  const formatar = (v: number | null) => paraCampo(v, casas, fixo ? casas : 0);
  const [texto, setTexto] = useState(() => formatar(valor));
  // Só arredonda o que a pessoa digitou: valor vindo de fora (ex.: consumo previsto) fica intacto.
  const digitou = useRef(false);
  // Valor mudou por fora (ex.: "restaurar padrão"): reescreve o texto.
  useEffect(() => {
    if (lerNumero(texto) !== valor) setTexto(formatar(valor));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [valor, casas, fixo]);

  return (
    <div className={cn("relative", className)}>
      <input
        className={cn(
          classeCampo,
          compacto ? "h-control-sm" : "h-control",
          "text-right tabular-nums",
          sufixo && "pr-8",
        )}
        inputMode="decimal"
        value={texto}
        placeholder={placeholder}
        autoFocus={autoFocus}
        disabled={disabled}
        aria-label={ariaLabel}
        onChange={(e) => {
          const t = e.target.value.replace(/[^\d.,-]/g, "");
          digitou.current = true;
          setTexto(t);
          onChange(lerNumero(t));
        }}
        onBlur={() => {
          if (!digitou.current) {
            setTexto(formatar(valor));
            return;
          }
          digitou.current = false;
          const lido = lerNumero(texto);
          const final = lido === null ? null : arredondar(lido, casas);
          if (final !== valor) onChange(final);
          setTexto(formatar(final));
        }}
      />
      {sufixo && (
        <span className="pointer-events-none absolute top-1/2 right-2.5 -translate-y-1/2 text-meta text-brand-muted">
          {sufixo}
        </span>
      )}
    </div>
  );
}

const COR_TOM = {
  normal: "text-brand-navy",
  bom: "text-success",
  ruim: "text-destructive",
  marca: "text-brand-blue",
  apagado: "text-brand-muted",
} as const;

/** Número de destaque com rótulo (indicadores no topo das telas e resumos). */
export function Indicador({
  rotulo,
  valor,
  detalhe,
  tom = "normal",
  grande,
  icone: Icone,
}: {
  rotulo: string;
  valor: ReactNode;
  detalhe?: ReactNode;
  tom?: keyof typeof COR_TOM;
  grande?: boolean;
  icone?: LucideIcon;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 px-5 py-4">
      {Icone && (
        <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-lg bg-[#eef2ff] text-brand-blue">
          <Icone className="size-[1.125rem]" strokeWidth={1.9} aria-hidden="true" />
        </span>
      )}
      <div className="min-w-0">
        <div className="text-meta font-medium text-brand-muted">{rotulo}</div>
        <div
          className={cn(
            "mt-0.5 font-semibold tracking-[-0.01em] tabular-nums",
            grande ? "text-[1.625rem] leading-tight" : "text-title-md",
            COR_TOM[tom],
          )}
        >
          {valor}
        </div>
        {detalhe && <div className="mt-0.5 text-meta text-brand-subtle">{detalhe}</div>}
      </div>
    </div>
  );
}

/** Faixa de indicadores dentro de um cartão, separados por linhas finas. */
export function Indicadores({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cn(
        "grid grid-cols-2 overflow-hidden rounded-xl border border-[#e6e9f4] bg-white shadow-[0_1px_2px_rgba(16,28,69,0.04)] md:grid-cols-4 md:divide-x md:divide-[#eef0f7]",
        className,
      )}
    >
      {children}
    </div>
  );
}

const BOTAO = {
  primario: buttonVariants({ variant: "brand" }),
  contorno: buttonVariants({ variant: "outline" }),
  acento: buttonVariants({ variant: "indigo" }),
  perigo: buttonVariants({
    variant: "outline",
    className:
      "text-destructive hover:border-destructive/40 hover:bg-destructive/5 active:bg-destructive/10",
  }),
  fantasma: buttonVariants({ variant: "ghost" }),
} as const;

/** Classe de botão para <button> e <Link> (mesmo visual do Button da UI). */
export const classeBotao = (tipo: keyof typeof BOTAO = "primario", className?: string) =>
  cn(BOTAO[tipo], className);

const MENSAGEM = {
  erro: { icone: CircleAlert, classe: "border-[#f6cfcf] bg-[#fdf3f3] text-[#b42318]" },
  ok: { icone: CircleCheck, classe: "border-[#c4ead3] bg-[#effaf3] text-[#15803d]" },
  aviso: { icone: TriangleAlert, classe: "border-[#f3dcae] bg-[#fff8ec] text-[#a15c07]" },
} as const;

export function Mensagem({
  tipo,
  children,
  className,
}: {
  tipo: keyof typeof MENSAGEM;
  children: ReactNode;
  className?: string;
}) {
  const { icone: Icone, classe } = MENSAGEM[tipo];
  return (
    <div
      role={tipo === "erro" ? "alert" : "status"}
      className={cn(
        "flex items-start gap-2.5 rounded-lg border px-3.5 py-2.5 text-ui animate-in fade-in-0 duration-200",
        classe,
        className,
      )}
    >
      <Icone className="mt-px size-4 shrink-0" strokeWidth={2.1} aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

/** Estado vazio: ícone (ou ilustração, em src/assets/ilustracoes), frase e (opcional) ações. */
export function Vazio({
  children,
  titulo,
  icone: Icone = Inbox,
  ilustracao,
  acoes,
  className,
}: {
  children?: ReactNode;
  titulo?: string;
  icone?: LucideIcon;
  /** URL da imagem (import do .svg); quando vem, entra no lugar do ícone. */
  ilustracao?: string;
  acoes?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center rounded-xl border border-dashed border-[#d9deef] bg-[#fafbfe] px-6 py-10 text-center",
        className,
      )}
    >
      {ilustracao ? (
        // Decorativa: o título logo abaixo já diz o que é.
        <img
          src={ilustracao}
          alt=""
          draggable={false}
          className="mb-2 h-32 w-auto select-none sm:h-40 animate-in fade-in-0 duration-300"
        />
      ) : (
        <span className="grid size-11 place-items-center rounded-xl bg-[#eef2ff] text-brand-blue">
          <Icone className="size-5" strokeWidth={1.9} aria-hidden="true" />
        </span>
      )}
      {titulo && <p className="mt-3 text-ui-lg font-semibold text-brand-ink">{titulo}</p>}
      {children && (
        <p
          className={cn(
            "max-w-md text-ui",
            titulo ? "mt-1 text-brand-muted" : "mt-3 font-medium text-brand-ink",
          )}
        >
          {children}
        </p>
      )}
      {acoes && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{acoes}</div>
      )}
    </div>
  );
}

export function Carregando({ texto = "Carregando…" }: { texto?: string }) {
  return (
    <div className="flex items-center gap-2 px-5 py-6 text-ui text-brand-muted" role="status">
      <LoaderCircle className="size-4 animate-spin text-brand-blue" aria-hidden="true" /> {texto}
    </div>
  );
}

const SELO = {
  neutro: "bg-[#f1f3fa] text-brand-muted",
  marca: "bg-[#eef2ff] text-brand-blue",
  bom: "bg-[#e9f9ef] text-[#15803d]",
  ruim: "bg-[#fdecec] text-[#dc2626]",
  aviso: "bg-[#fff4e0] text-[#b45309]",
} as const;

/** Etiqueta curta (status, unidade, contagem). */
export function Selo({
  tom = "neutro",
  children,
  className,
}: {
  tom?: keyof typeof SELO;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full px-2 py-px text-micro font-semibold whitespace-nowrap",
        SELO[tom],
        className,
      )}
    >
      {children}
    </span>
  );
}

/** Classes das tabelas (cabeçalho cinza-claro, linhas de 44px, divisórias finas). */
export const tabela = {
  tabela: "w-full border-collapse text-ui text-brand-ink",
  cabeca: "h-row-header bg-[#f6f7fb] text-left text-meta text-brand-muted",
  th: "px-4 font-semibold whitespace-nowrap",
  linha: "h-row border-t border-[#eef0f7] transition-colors",
  linhaClicavel:
    "h-row cursor-pointer border-t border-[#eef0f7] transition-colors outline-none hover:bg-[#f8f9fd] focus-visible:bg-[#f3f5ff] focus-visible:shadow-[inset_3px_0_0_var(--color-brand-blue)]",
  td: "px-4 py-2",
  rodape: "border-t border-[#eef0f7] bg-[#fafbfe] px-5 py-2.5 text-meta text-brand-subtle",
} as const;

/** Cor do texto de uma variação: `bomSeAlta` diz se subir é bom (rendimento) ou ruim (custo). */
export function tomVariacao(v: number | null, bomSeAlta: boolean): "bom" | "ruim" | "apagado" {
  if (v === null || Math.abs(v) < 0.05) return "apagado";
  return v > 0 === bomSeAlta ? "bom" : "ruim";
}

export const corTom = {
  bom: "text-success",
  ruim: "text-destructive",
  apagado: "text-brand-muted",
} as const;
