import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";

// Só casa as rotas, sem rodar loaders nem renderizar.
describe("rotas", () => {
  const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

  it.each([
    "/",
    "/login",
    "/custos",
    "/parametros",
    "/producoes",
    "/producoes/nova",
    "/fichas/nova",
    "/producoes/abc",
  ])("%s tem página", (caminho) => {
    expect(router.matchRoutes(caminho).at(-1)?.routeId).not.toBe(rootRouteId);
  });
});
