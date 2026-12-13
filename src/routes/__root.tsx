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

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { SCRIPT_TEMA } from "../lib/tema";

function NotFoundComponent() {
  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md border border-border bg-card px-8 py-8 text-center">
        <h1 className="font-mono text-5xl font-bold text-primary">404</h1>
        <p className="mt-3 text-sm text-muted-foreground">Esta página não existe.</p>
        <Link
          to="/"
          className="mt-6 inline-flex h-9 items-center bg-primary px-5 font-mono text-xs font-bold tracking-[0.15em] text-primary-foreground"
        >
          VOLTAR ÀS FICHAS
        </Link>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="max-w-md border border-border bg-card px-8 py-8 text-center">
        <h1 className="font-mono text-lg font-bold tracking-[0.15em]">A PÁGINA NÃO CARREGOU</h1>
        <p className="mt-2 font-mono text-xs text-destructive">
          {error instanceof Error ? error.message : String(error)}
        </p>
        <div className="mt-6 flex justify-center gap-2">
          <button
            onClick={() => {
              void router.invalidate();
              reset();
            }}
            className="h-9 bg-primary px-5 font-mono text-xs font-bold tracking-[0.15em] text-primary-foreground"
          >
            TENTAR DE NOVO
          </button>
          <a
            href="/"
            className="flex h-9 items-center border border-border px-5 font-mono text-xs text-muted-foreground hover:text-foreground"
          >
            INÍCIO
          </a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Ficha Técnica — Beija-Flor" },
      {
        name: "description",
        content: "Ficha técnica, produção e formação de preço para lojas do Beija-Flor ERP",
      },
    ],
    links: [
      { rel: "stylesheet", href: appCss },
      { rel: "preconnect", href: "https://fonts.googleapis.com" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600&family=JetBrains+Mono:wght@400;500;700&display=swap",
      },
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
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_TEMA }} />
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
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <Outlet />
    </QueryClientProvider>
  );
}
