import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";
import { FileQuestion, RotateCcw, TriangleAlert } from "lucide-react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { Simbolo } from "../components/marca";
import { buttonVariants } from "../components/ui/button";
import { Toaster } from "../components/ui/sonner";
import { TooltipProvider } from "../components/ui/tooltip";

function CartaoAviso({ children }: { children: ReactNode }) {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-[#eef1fb] bg-[radial-gradient(60%_50%_at_0%_0%,#f6f7ff_0%,transparent_60%),radial-gradient(50%_60%_at_100%_100%,#e3e8fb_0%,transparent_60%)] px-4">
      <div className="w-full max-w-md rounded-2xl bg-white px-8 py-9 text-center shadow-[0_30px_70px_-28px_rgba(16,28,69,0.35)] ring-1 ring-[#dfe3f6]/70">
        <Simbolo className="mx-auto w-12" />
        {children}
      </div>
    </div>
  );
}

function NotFoundComponent() {
  return (
    <CartaoAviso>
      <span className="mx-auto mt-6 grid size-11 place-items-center rounded-xl bg-[#eef2ff] text-brand-blue">
        <FileQuestion className="size-5" strokeWidth={1.9} />
      </span>
      <h1 className="mt-3 text-title-md font-semibold text-brand-navy">Página não encontrada</h1>
      <p className="mt-1 text-ui text-brand-muted">O endereço não existe ou foi alterado.</p>
      <Link to="/" className={buttonVariants({ variant: "brand", className: "mt-6" })}>
        Voltar às fichas
      </Link>
    </CartaoAviso>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <CartaoAviso>
      <span className="mx-auto mt-6 grid size-11 place-items-center rounded-xl bg-[#fdecec] text-[#dc2626]">
        <TriangleAlert className="size-5" strokeWidth={1.9} />
      </span>
      <h1 className="mt-3 text-title-md font-semibold text-brand-navy">A página não carregou</h1>
      <p className="mt-1 text-ui break-words text-brand-muted">
        {error instanceof Error ? error.message : String(error)}
      </p>
      <div className="mt-6 flex justify-center gap-2">
        <button
          onClick={() => {
            void router.invalidate();
            reset();
          }}
          className={buttonVariants({ variant: "brand" })}
        >
          <RotateCcw /> Tentar de novo
        </button>
        <a href="/" className={buttonVariants({ variant: "outline" })}>
          Início
        </a>
      </div>
    </CartaoAviso>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { name: "theme-color", content: "#101C45" },
      { title: "Ficha Técnica — Beija-Flor" },
      {
        name: "description",
        content: "Ficha técnica, produção e formação de preço para lojas do Beija-Flor ERP",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
        <Outlet />
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}
