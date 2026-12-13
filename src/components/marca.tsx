// Marca do app no padrão visual do HubDrive: símbolo em gradiente azul→violeta (uma ficha com
// a seta de resultado) e o nome em Outfit, com a segunda palavra em gradiente.

import { useId } from "react";
import { cn } from "@/lib/utils";

export const APP = {
  nome: "Ficha Técnica",
  partes: { primeira: "Ficha", segunda: "Técnica" },
  slogan: "Custo real, produção e preço de venda em um só lugar.",
  subtitulo: "Produção e preço",
} as const;

/** Ids de gradiente únicos por instância (o useId traz caracteres que quebram url(#…)). */
const idSvg = (id: string) => id.replace(/[^a-zA-Z0-9_-]/g, "");

export function Simbolo({ className, titulo }: { className?: string; titulo?: string }) {
  const id = idSvg(useId());
  return (
    <svg
      viewBox="0 0 48 48"
      className={cn("h-auto shrink-0", className)}
      role={titulo ? "img" : undefined}
      aria-hidden={titulo ? undefined : true}
    >
      {titulo && <title>{titulo}</title>}
      <defs>
        <linearGradient id={`${id}-fundo`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4aa8ff" />
          <stop offset="0.5" stopColor="#2f6ff5" />
          <stop offset="1" stopColor="#5a3fe6" />
        </linearGradient>
        <linearGradient id={`${id}-brilho`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" stopOpacity="0.38" />
          <stop offset="1" stopColor="#ffffff" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`${id}-moeda`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="1" stopColor="#16a34a" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="44" height="44" rx="13" fill={`url(#${id}-fundo)`} />
      <path
        d="M15 2h18a13 13 0 0 1 13 13v3C34 24 18 24 2 17v-2A13 13 0 0 1 15 2Z"
        fill={`url(#${id}-brilho)`}
      />
      {/* Ficha */}
      <rect x="12.5" y="11" width="21" height="27" rx="4" fill="#ffffff" />
      <rect
        x="18"
        y="8"
        width="10"
        height="5.5"
        rx="2.75"
        fill="#c9d8ff"
        stroke="#ffffff"
        strokeWidth="1.6"
      />
      <rect x="16.5" y="18" width="13" height="2.4" rx="1.2" fill="#2f6ff5" />
      <rect x="16.5" y="23.2" width="10" height="2.4" rx="1.2" fill="#9db7ff" />
      <rect x="16.5" y="28.4" width="6.5" height="2.4" rx="1.2" fill="#c9d8ff" />
      {/* Resultado */}
      <circle
        cx="33.5"
        cy="33.5"
        r="8"
        fill={`url(#${id}-moeda)`}
        stroke="#ffffff"
        strokeWidth="2"
      />
      <path
        d="m29.6 35.6 2.6-2.7 2 2 3.3-3.8"
        fill="none"
        stroke="#ffffff"
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function NomeApp({
  className,
  tom = "claro",
  monocromatico = false,
}: {
  className?: string;
  /** "escuro" = sobre fundo escuro (texto claro) */
  tom?: "claro" | "escuro";
  monocromatico?: boolean;
}) {
  const base = tom === "escuro" ? "text-white" : "text-brand-navy";
  return (
    <span
      className={cn(
        "font-display leading-none font-medium tracking-[-0.025em] whitespace-nowrap",
        className,
      )}
    >
      <span className={base}>{APP.partes.primeira} </span>
      <span
        className={cn(
          monocromatico
            ? base
            : cn(
                "bg-clip-text text-transparent",
                tom === "escuro"
                  ? "bg-[linear-gradient(100deg,#4aa8ff_0%,#2f86ff_55%,#2f6ff5_100%)]"
                  : "bg-[linear-gradient(100deg,#2f80ff_0%,#2563eb_60%,#2a55e6_100%)]",
              ),
        )}
      >
        {APP.partes.segunda}
      </span>
    </span>
  );
}

const TAMANHOS = {
  md: { simbolo: "w-10", nome: "text-[1.25rem]", espaco: "gap-2.5" },
  lg: { simbolo: "w-[5.6rem]", nome: "text-[2.75rem]", espaco: "gap-[1.1rem]" },
} as const;

export function Logo({
  tamanho = "md",
  tom = "claro",
  monocromatico = false,
  subtitulo = false,
  className,
}: {
  tamanho?: keyof typeof TAMANHOS;
  tom?: "claro" | "escuro";
  monocromatico?: boolean;
  subtitulo?: boolean;
  className?: string;
}) {
  const t = TAMANHOS[tamanho];
  return (
    <span className={cn("inline-flex items-center", t.espaco, className)}>
      <Simbolo className={t.simbolo} />
      <span className="flex flex-col">
        <NomeApp className={t.nome} tom={tom} monocromatico={monocromatico} />
        {subtitulo && (
          <span
            className={cn(
              "mt-1 text-micro font-medium whitespace-nowrap",
              tom === "escuro" ? "text-[#c7d0f0]" : "text-brand-muted",
            )}
          >
            {APP.subtitulo}
          </span>
        )}
      </span>
    </span>
  );
}
