// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

// O Nitro usa um index.html na raiz do projeto como página de TODAS as rotas, e o app some. O Plesk
// cria um (a "Domain Default page") na pasta do domínio, então o build no servidor para aqui com o
// motivo, em vez de publicar a página padrão.
if (existsSync(fileURLToPath(new URL("./index.html", import.meta.url)))) {
  throw new Error(
    "Há um index.html na raiz do projeto (no Plesk, a página padrão do domínio). Apague-o: o " +
      "Nitro o serviria em todas as rotas no lugar do app.",
  );
}

// Versão do app (campo "version" do package.json), mostrada na tela de login. Para publicar uma
// versão nova: npm version patch --no-git-tag-version (correção) ou minor (novidade).
const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

export default defineConfig({
  tanstackStart: {
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
  // 5180 é do alterfiscal e 5183 do painel da loja (BFStore); strictPort falha logo em vez de
  // cair noutra porta.
  vite: {
    define: { __APP_VERSION__: JSON.stringify(version) },
    server: { host: "localhost", port: 5185, strictPort: true },
  },
  // Servidor Node (.output/server/index.mjs), com as dependências dentro de .output: é o que o
  // app.js sobe no Passenger do Plesk (e o que o Electron subiria, se o app virar desktop).
  // Sem isto o build sairia para Cloudflare (padrão do @lovable.dev/vite-tanstack-config).
  nitro: { preset: "node-server" },
});
