// Ficha Técnica em produção: arquivo de inicialização do Passenger do Plesk (Application Startup
// File = app.js, o padrão do Plesk). Mesmo esquema do HubDrive (docs-sevcont), mas aqui o
// servidor é o do build (Nitro, em .output/server): ele entrega a página e os arquivos de
// .output/public, e já traz as dependências dentro de .output (não precisa de npm install no
// servidor). Não renomeie para server.js: o Nitro pega um server.js da raiz como entrada do
// servidor e o build quebra.
//
// Endereço da API: VITE_API_URL lido ao subir, da PASTA DO PROJETO (a deste arquivo; sob o
// Passenger a pasta atual pode ser outra), e posto na página pelo src/server.ts. Mudou o .env,
// "Restart App", sem novo build. Prioridade: variável do painel do Plesk > .env.production > .env >
// o endereço gravado no build.
//
// Sob o Passenger a porta é dele (o listen é redirecionado); PORT só vale ao rodar à mão (npm start).
import { join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const PASTA = fileURLToPath(new URL(".", import.meta.url));
const ENTRADA = join(PASTA, ".output", "server", "index.mjs");

// process.loadEnvFile não sobrescreve o que já existe: o painel do Plesk vence, e o primeiro
// arquivo vence o segundo.
const lidos = [];
for (const nome of [".env.production", ".env"]) {
  try {
    process.loadEnvFile(join(PASTA, nome));
    lidos.push(nome);
  } catch (erro) {
    if (erro.code !== "ENOENT") console.error(`[ficha] não consegui ler ${nome}:`, erro.message);
  }
}
process.env.PORT ??= process.env.NITRO_PORT ?? "4185";

console.log(
  `[ficha] .env lido: ${lidos.length ? lidos.map((n) => join(PASTA, n)).join(", ") : `nenhum em ${PASTA}`}`,
);
console.log(
  `[ficha] API: ${process.env.VITE_API_URL?.trim() || "VITE_API_URL não definido (vale o endereço gravado no build)"}`,
);

// Sem await no topo: o Passenger pode carregar este arquivo com require(), e require() de um ESM
// com top-level await falha (ERR_REQUIRE_ASYNC_MODULE).
import(pathToFileURL(ENTRADA).href).catch((erro) => {
  if (erro.code === "ERR_MODULE_NOT_FOUND" && erro.message.includes(".output")) {
    console.error(
      `[ficha] ${ENTRADA} não existe: rode \`npm run build\` (ou envie a pasta .output).`,
    );
  }
  console.error(erro);
  process.exit(1);
});
