import { useNavigate } from "@tanstack/react-router";
import { ChevronDown, LogOut, Menu, SlidersHorizontal, Store } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { lerSessao } from "@/lib/api";
import { useSessaoFicha } from "@/lib/dados";
import { cn } from "@/lib/utils";

function iniciais(nome: string) {
  const partes = nome
    .trim()
    .split(/[\s._-]+/)
    .filter(Boolean);
  const [a = "", b = ""] = partes;
  return ((a[0] ?? "") + (b[0] ?? a[1] ?? "")).toUpperCase() || "?";
}

function Avatar({ nome, grande }: { nome: string; grande?: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "grid shrink-0 place-items-center rounded-full bg-gradient-badge font-semibold text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.22)]",
        grande ? "size-9 text-ui" : "size-8 text-meta",
      )}
    >
      {iniciais(nome)}
    </span>
  );
}

function MenuConta({ aoSair }: { aoSair: () => void }) {
  const navigate = useNavigate();
  const local = lerSessao();
  const sessao = useSessaoFicha();
  const usuario = local?.usuario.username ?? "Usuário";
  const loja = sessao.data?.empresa.nome ?? local?.empresa?.nome ?? "Loja";

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          className="focus-ring flex items-center gap-1 rounded-full p-0.5 pr-1 transition-colors hover:bg-[#f1f3fa] data-[state=open]:bg-[#f1f3fa] md:gap-2.5 md:pr-2"
          aria-label={`Menu da conta de ${usuario}`}
        >
          <Avatar nome={usuario} grande />
          <span className="hidden max-w-56 min-w-0 text-left md:block">
            <span className="block truncate text-ui font-semibold text-brand-ink">{usuario}</span>
            <span className="block truncate text-meta text-brand-muted">Administrador da loja</span>
          </span>
          <ChevronDown className="size-4 shrink-0 text-brand-muted" />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <div className="flex items-center gap-2.5 px-2 py-1.5">
          <Avatar nome={usuario} />
          <div className="min-w-0">
            <p className="truncate text-ui font-semibold text-brand-ink">{usuario}</p>
            <p className="truncate text-meta text-brand-muted">{loja}</p>
          </div>
        </div>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={() => void navigate({ to: "/parametros" })}>
          <SlidersHorizontal />
          Parâmetros de preço
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={aoSair}>
          <LogOut />
          Sair
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function BarraSuperior({
  aoAbrirMenu,
  aoSair,
}: {
  aoAbrirMenu: () => void;
  aoSair: () => void;
}) {
  const sessao = useSessaoFicha();
  const loja = sessao.data?.empresa.nome ?? lerSessao()?.empresa?.nome ?? "Loja";

  return (
    <header
      className={cn(
        "sticky top-0 z-30 border-b border-[#e6e9f4] bg-white",
        // Extensão branca por trás da barra lateral (que fica por cima, arredondada)
        "before:pointer-events-none before:absolute before:top-0 before:right-full before:-bottom-px before:w-sidebar before:border-b before:border-[#e6e9f4] before:bg-white max-lg:before:hidden",
      )}
    >
      <div className="flex h-topbar items-center gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={aoAbrirMenu}
          className="focus-ring grid size-control shrink-0 place-items-center rounded-lg text-brand-ink hover:bg-[#f1f3fa] lg:hidden"
          aria-label="Abrir menu"
        >
          <Menu className="size-5" />
        </button>

        <div className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-control shrink-0 place-items-center rounded-lg bg-[#eef2ff] text-brand-blue">
            <Store className="size-[1.125rem]" strokeWidth={1.9} />
          </span>
          <div className="min-w-0 leading-tight">
            <p className="text-meta text-brand-muted">Loja</p>
            <p className="truncate text-ui-lg font-semibold text-brand-ink">{loja}</p>
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1.5 sm:gap-3">
          <MenuConta aoSair={aoSair} />
        </div>
      </div>
    </header>
  );
}
