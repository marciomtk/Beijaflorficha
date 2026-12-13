import { Outlet, createFileRoute, redirect, useNavigate, useRouter } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState, type CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { notify } from "@/components/comum/notify";
import { BarraLateral } from "@/components/layout/BarraLateral";
import { BarraSuperior } from "@/components/layout/BarraSuperior";
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@/components/ui/sheet";
import { definirAoExpirar, lerSessao, limparSessao } from "@/lib/api";
import { useEstadoSalvo } from "@/lib/estado-salvo";
import { cn } from "@/lib/utils";

// Layout das telas logadas: barra lateral fixa e recolhível (menu deslizante no celular), barra
// superior com a loja e a conta, e o conteúdo da rota. A sessão (token do BFStore) fica no
// navegador, então estas rotas rodam só no cliente.
export const Route = createFileRoute("/_app")({
  ssr: false,
  beforeLoad: () => {
    if (!lerSessao()) throw redirect({ to: "/login" });
  },
  component: Layout,
});

function Layout() {
  const navigate = useNavigate();
  const router = useRouter();
  const qc = useQueryClient();
  const [menuAberto, setMenuAberto] = useState(false);
  const [recolhida, setRecolhida] = useEstadoSalvo("barra-lateral-recolhida", false);

  const sair = async () => {
    limparSessao();
    qc.clear();
    await navigate({ to: "/login" });
    notify.info("Sessão encerrada", "Você saiu da sua conta com segurança.");
  };

  // Token vencido em qualquer chamada: volta para o login.
  useEffect(() => {
    definirAoExpirar(() => {
      qc.clear();
      void router.navigate({ to: "/login" });
      notify.warning("Sessão expirada", "Entre de novo para continuar.");
    });
    return () => definirAoExpirar(() => {});
  }, [qc, router]);

  // Atalho Ctrl/⌘ + B para recolher/expandir a barra lateral
  useEffect(() => {
    function aoTeclar(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "b") {
        e.preventDefault();
        setRecolhida((v) => !v);
      }
    }
    window.addEventListener("keydown", aoTeclar);
    return () => window.removeEventListener("keydown", aoTeclar);
  }, [setRecolhida]);

  const rotuloRecolher = recolhida ? "Expandir menu lateral" : "Recolher menu lateral";

  return (
    <div
      className="flex min-h-dvh bg-[#f4f6fc]"
      style={
        {
          "--sidebar-current": recolhida
            ? "var(--spacing-sidebar-collapsed)"
            : "var(--spacing-sidebar)",
        } as CSSProperties
      }
    >
      <aside
        className={cn(
          // Cartão flutuante acima da barra superior, que passa por trás dele
          "sticky top-0 z-40 hidden h-dvh shrink-0 p-1.5 transition-[width] duration-200 ease-out lg:block",
          recolhida ? "w-sidebar-collapsed" : "w-sidebar",
        )}
        aria-label="Barra lateral"
      >
        <div className="relative h-full">
          <BarraLateral className="rounded-xl" recolhida={recolhida} />
          <button
            type="button"
            onClick={() => setRecolhida((v) => !v)}
            aria-label={rotuloRecolher}
            aria-expanded={!recolhida}
            title={`${rotuloRecolher} (Ctrl+B)`}
            className="focus-ring absolute top-7 -right-3 grid size-6 place-items-center rounded-full border border-[#dfe3f0] bg-white text-brand-ink shadow-[0_2px_6px_rgba(16,28,69,0.16)] transition-colors hover:bg-[#f1f3fa]"
          >
            {recolhida ? (
              <ChevronRight className="size-3.5" />
            ) : (
              <ChevronLeft className="size-3.5" />
            )}
          </button>
        </div>
      </aside>

      <Sheet open={menuAberto} onOpenChange={setMenuAberto}>
        <SheetContent
          side="left"
          className="w-sidebar max-w-[86vw] bg-transparent p-0"
          showCloseButton={false}
        >
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">Navegação principal</SheetDescription>
          <BarraLateral aoNavegar={() => setMenuAberto(false)} />
        </SheetContent>
      </Sheet>

      <div className="flex min-w-0 flex-1 flex-col">
        <BarraSuperior aoAbrirMenu={() => setMenuAberto(true)} aoSair={() => void sair()} />
        <main className="flex-1 px-4 pt-5 pb-10 sm:px-6">
          <div className="mx-auto max-w-[1440px] animate-in fade-in-0 duration-300">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
