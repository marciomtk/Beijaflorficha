// Painel institucional da tela de login (lado esquerdo), no padrão do HubDrive: fundo azul com
// brilhos e ondas, a marca, os destaques do produto e uma ficha técnica de exemplo flutuando.
// Medidas em rem: a tela de login usa a escala fixa (html.auth-scale, ver styles.css).

import { BadgePercent, ClipboardList, Factory, Receipt, TrendingUp } from "lucide-react";
import { APP, NomeApp, Simbolo } from "@/components/marca";
import { cn } from "@/lib/utils";

const DESTAQUES = [
  { icone: ClipboardList, titulo: "Ficha técnica", descricao: "Insumos, medidas e rendimento" },
  { icone: Receipt, titulo: "Custo do ERP", descricao: "Atualizado com um clique" },
  { icone: Factory, titulo: "Produção real", descricao: "Previsto × realizado" },
  { icone: BadgePercent, titulo: "Preço de venda", descricao: "Pela margem de contribuição" },
] as const;

function Fundo() {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden="true">
      <div className="absolute inset-0 bg-[linear-gradient(140deg,#0a1350_0%,#0e1a60_34%,#14258a_66%,#1c38bd_100%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(55%_45%_at_96%_6%,rgba(84,128,255,0.55),transparent_70%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(42%_32%_at_62%_80%,rgba(48,140,255,0.32),transparent_72%)]" />
      <div className="absolute inset-0 bg-[radial-gradient(40%_30%_at_0%_100%,rgba(101,56,232,0.45),transparent_70%)]" />

      {/* Faixa de luz diagonal (canto superior direito) */}
      <svg
        className="absolute top-0 right-0 h-[48%] w-[62%] opacity-90"
        viewBox="0 0 520 470"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="pm-faixa" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#6d8dff" stopOpacity="0.32" />
            <stop offset="1" stopColor="#6d8dff" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="pm-faixa-2" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#9fb4ff" stopOpacity="0.22" />
            <stop offset="1" stopColor="#9fb4ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[0, 1, 2, 3].map((passo) => (
          <g key={passo} transform={`translate(${passo * 2.4} ${-passo * 2})`}>
            <path
              d="M250 0 C 340 110, 430 220, 520 330 L520 0 Z"
              fill="url(#pm-faixa)"
              opacity={0.27}
            />
            <path
              d="M380 0 C 430 70, 480 130, 520 190 L520 0 Z"
              fill="url(#pm-faixa-2)"
              opacity={0.27}
            />
          </g>
        ))}
      </svg>

      {/* Onda escura inferior */}
      <svg
        className="absolute right-0 bottom-0 h-[16%] w-[80%]"
        viewBox="0 0 660 150"
        preserveAspectRatio="none"
      >
        <path d="M0 150 C 180 70, 420 40, 660 58 L660 150 Z" fill="#0a1352" opacity="0.55" />
      </svg>

      {/* Onda roxa (canto inferior esquerdo) */}
      <svg
        className="absolute bottom-0 left-0 h-[11%] w-[52%]"
        viewBox="0 0 430 110"
        preserveAspectRatio="none"
      >
        <defs>
          <linearGradient id="pm-onda" x1="0" y1="0" x2="1" y2="0.4">
            <stop offset="0" stopColor="#7350f0" />
            <stop offset="0.6" stopColor="#5a3fdc" />
            <stop offset="1" stopColor="#4330c4" />
          </linearGradient>
        </defs>
        <path
          d="M0 62 C 45 25, 110 4, 175 8 C 265 14, 345 62, 430 110 L0 110 Z"
          fill="url(#pm-onda)"
        />
        <path
          d="M0 62 C 45 25, 110 4, 175 8 C 265 14, 345 62, 430 110"
          fill="none"
          stroke="#a48cff"
          strokeOpacity="0.45"
          strokeWidth="1.5"
        />
      </svg>

      {/* Partículas */}
      <span className="absolute top-[12%] left-[56%] size-1 rounded-full bg-sky-200/60 motion-safe:animate-glow" />
      <span className="absolute top-[34%] left-[78%] size-[3px] rounded-full bg-sky-200/50 motion-safe:animate-glow [animation-delay:-1.5s]" />
      <span className="absolute top-[52%] left-[64%] size-[3px] rounded-full bg-white/40 motion-safe:animate-glow [animation-delay:-3s]" />
      <span className="absolute top-[24%] left-[88%] size-1 rounded-full bg-white/50 motion-safe:animate-glow [animation-delay:-2s]" />
    </div>
  );
}

const INSUMOS = [
  ["Farinha de trigo", "5 kg", "R$ 18,50"],
  ["Fermento biológico", "100 g", "R$ 2,10"],
  ["Açúcar", "200 g", "R$ 0,96"],
  ["Sal", "80 g", "R$ 0,24"],
] as const;

/** Ficha técnica de exemplo (pão francês, lote de 200 un) com o preço e o rendimento. */
function Ilustracao({ className }: { className?: string }) {
  return (
    <div className={cn("relative", className)} aria-hidden="true">
      {/* Anel de luz atrás da ficha */}
      <div className="absolute top-1/2 left-[42%] h-[70%] w-[90%] -translate-x-1/2 -translate-y-1/2 rounded-[50%] border border-sky-300/30 shadow-[0_0_40px_rgba(56,189,248,0.25)]" />

      <div className="relative ml-[1.5rem] w-[23rem] rounded-[1.1rem] bg-white p-[1.25rem] text-brand-ink shadow-[0_30px_60px_-20px_rgba(5,10,40,0.7)] ring-1 ring-white/40 motion-safe:animate-float-slow">
        <div className="flex items-center gap-[0.75rem]">
          <span className="grid size-[2.6rem] place-items-center rounded-[0.7rem] bg-[#eef2ff] text-brand-blue">
            <ClipboardList className="size-[1.3rem]" strokeWidth={1.9} />
          </span>
          <div className="min-w-0">
            <p className="text-[1.15rem] leading-tight font-semibold text-brand-navy">
              Pão francês
            </p>
            <p className="text-[0.9rem] text-brand-muted">Lote de 200 un · rende 190 un</p>
          </div>
        </div>
        <div className="mt-[1rem] space-y-[0.45rem] border-t border-[#eef0f7] pt-[0.85rem]">
          {INSUMOS.map(([nome, qtd, custo]) => (
            <div key={nome} className="flex items-center gap-[0.6rem] text-[0.95rem]">
              <span className="size-[0.45rem] shrink-0 rounded-full bg-[#9db7ff]" />
              <span className="min-w-0 flex-1 truncate">{nome}</span>
              <span className="text-brand-muted tabular-nums">{qtd}</span>
              <span className="w-[4.6rem] text-right font-medium tabular-nums">{custo}</span>
            </div>
          ))}
          <p className="pl-[1.05rem] text-[0.88rem] text-brand-muted">+ 5 insumos e embalagem</p>
        </div>
        <div className="mt-[0.9rem] flex items-center justify-between rounded-[0.7rem] bg-[#f5f8ff] px-[0.85rem] py-[0.6rem]">
          <span className="text-[0.92rem] text-brand-muted">Custo por unidade</span>
          <span className="text-[1.1rem] font-semibold text-brand-navy tabular-nums">R$ 0,32</span>
        </div>
      </div>

      {/* Preço sugerido */}
      <div className="absolute top-[0.5rem] -right-[1rem] rounded-[0.9rem] bg-gradient-brand px-[1rem] py-[0.7rem] text-white shadow-[0_18px_36px_-12px_rgba(47,99,234,0.9)] ring-1 ring-white/20 motion-safe:animate-float [animation-delay:-2s]">
        <p className="text-[0.82rem] text-white/80">Preço sugerido</p>
        <p className="text-[1.45rem] leading-tight font-semibold tabular-nums">R$ 0,85</p>
      </div>

      {/* Rendimento */}
      <div className="absolute -bottom-[0.6rem] -right-[0.4rem] flex items-center gap-[0.6rem] rounded-[0.9rem] bg-white px-[0.9rem] py-[0.6rem] shadow-[0_18px_36px_-14px_rgba(5,10,40,0.7)] motion-safe:animate-float [animation-delay:-4s]">
        <span className="grid size-[2.1rem] place-items-center rounded-full bg-[#e9f9ef] text-[#16a34a]">
          <TrendingUp className="size-[1.1rem]" strokeWidth={2.2} />
        </span>
        <div>
          <p className="text-[0.82rem] text-brand-muted">Margem</p>
          <p className="text-[1.1rem] leading-tight font-semibold text-[#15803d] tabular-nums">
            32,0%
          </p>
        </div>
      </div>
    </div>
  );
}

export function PainelMarca({ className }: { className?: string }) {
  return (
    <aside
      className={cn(
        // decoracao-com-pausa: as animações decorativas param depois de alguns ciclos (styles.css)
        "decoracao-com-pausa relative isolate flex-col overflow-hidden text-white",
        // O painel branco sobrepõe 1.75rem deste painel; o padding direito compensa
        "pt-[2.6rem] pr-[6rem] pb-[2rem] pl-[4.4rem]",
        className,
      )}
    >
      <Fundo />

      <header className="relative motion-safe:animate-fade-up">
        <div className="flex items-center gap-[1.4rem]">
          <Simbolo className="w-[5.4rem] drop-shadow-[0_10px_24px_rgba(47,99,234,0.55)]" />
          <NomeApp className="text-[3.1rem]" tom="escuro" />
        </div>
        <p className="mt-[0.6rem] max-w-[26rem] pl-[6.8rem] text-[1.3rem] leading-[1.3] text-[#d3daf6]">
          {APP.slogan}
        </p>
      </header>

      <ul className="relative mt-[2rem] grid max-w-[38rem] grid-cols-2 gap-x-[1.75rem] gap-y-[1rem]">
        {DESTAQUES.map(({ icone: Icone, titulo, descricao }, i) => (
          <li
            key={titulo}
            className="group flex items-center gap-[1rem] motion-safe:animate-fade-up"
            style={{ animationDelay: `${150 + i * 90}ms` }}
          >
            <span className="relative grid size-[3.2rem] shrink-0 place-items-center rounded-full bg-gradient-badge text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_12px_26px_-10px_rgba(70,50,230,0.9)] ring-1 ring-white/10 transition-transform duration-300 group-hover:scale-105">
              <Icone className="size-[1.45rem]" strokeWidth={2.1} aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[1.05rem] leading-tight font-medium text-white">{titulo}</p>
              <p className="mt-[0.25rem] text-[0.94rem] leading-tight text-[#c9d0ee]">
                {descricao}
              </p>
            </div>
          </li>
        ))}
      </ul>

      <div className="relative mt-[1.5rem] flex min-h-[18rem] flex-1 items-center justify-center motion-safe:animate-fade-up [animation-delay:250ms]">
        <Ilustracao />
      </div>
    </aside>
  );
}
