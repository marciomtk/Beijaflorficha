// Impressão dos relatórios: o relatório (um componente React próprio para papel, não a
// tela) é desenhado num quadro escondido, com folha A4 e estilo só dele, e vai para a
// impressão do navegador — de lá dá para imprimir ou salvar em PDF.

import type { ReactElement } from "react";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";

const estilo = (rodape: string) => `
@page {
  size: A4;
  margin: 14mm 12mm 16mm;
  @bottom-left {
    content: "${rodape}";
    font: 7.5pt "Segoe UI", Roboto, Arial, sans-serif;
    color: #6b7280;
  }
  @bottom-right {
    content: "Página " counter(page) " de " counter(pages);
    font: 7.5pt "Segoe UI", Roboto, Arial, sans-serif;
    color: #6b7280;
  }
}
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #fff; }
body {
  font: 9pt/1.35 "Segoe UI", Roboto, Arial, sans-serif;
  color: #111827;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.cabecalho {
  display: flex; justify-content: space-between; align-items: flex-end; gap: 12pt;
  padding-bottom: 7pt; margin-bottom: 4pt; border-bottom: 2pt solid #1e3a8a;
}
.cabecalho .loja { font-size: 8pt; font-weight: 600; color: #4b5563; text-transform: uppercase; letter-spacing: .05em; }
.cabecalho h1 { margin: 2pt 0 1pt; font-size: 16pt; line-height: 1.15; color: #0f1f4b; }
.cabecalho .assunto { font-size: 10.5pt; font-weight: 600; color: #1f2937; }
.cabecalho .emissao { text-align: right; font-size: 7.5pt; color: #6b7280; white-space: nowrap; }
.selo { display: inline-block; margin-left: 6pt; padding: 0 5pt; border: 1px solid #b91c1c; border-radius: 3pt; font-size: 7.5pt; font-weight: 700; color: #b91c1c; vertical-align: 2pt; }
h2 {
  margin: 13pt 0 5pt; padding-bottom: 2pt; border-bottom: 1px solid #cbd5e1;
  font-size: 9.5pt; font-weight: 700; text-transform: uppercase; letter-spacing: .04em; color: #0f1f4b;
  break-after: avoid; page-break-after: avoid;
}
section { break-inside: auto; }
.quadros { display: grid; gap: 1px; background: #e5e7eb; border: 1px solid #e5e7eb; border-radius: 3pt; overflow: hidden; break-inside: avoid; }
.quadros > div { background: #fff; padding: 4pt 7pt 5pt; min-width: 0; }
.quadros .rotulo { font-size: 7pt; font-weight: 600; text-transform: uppercase; letter-spacing: .03em; color: #6b7280; }
.quadros .valor { font-size: 10.5pt; font-weight: 700; color: #111827; font-variant-numeric: tabular-nums; }
.quadros .valor.grande { font-size: 13pt; color: #1d4ed8; }
.quadros .valor.bom { color: #15803d; }
.quadros .valor.ruim { color: #b91c1c; }
.quadros .valor.apagado { color: #6b7280; }
.quadros .detalhe { font-size: 7.5pt; color: #6b7280; }
table { width: 100%; border-collapse: collapse; font-size: 8.3pt; }
thead { display: table-header-group; }
tfoot { display: table-row-group; }
th { padding: 3.5pt 5pt; background: #f1f5f9; border-bottom: 1pt solid #94a3b8; text-align: left; font-size: 7.5pt; font-weight: 700; color: #334155; text-transform: uppercase; letter-spacing: .02em; }
td { padding: 3pt 5pt; border-bottom: 1px solid #e5e7eb; vertical-align: top; }
tr { break-inside: avoid; page-break-inside: avoid; }
th.n, td.n { text-align: right; white-space: nowrap; font-variant-numeric: tabular-nums; }
td.ordem { width: 18pt; color: #9ca3af; }
tfoot td { border-top: 1pt solid #64748b; border-bottom: 0; background: #f8fafc; font-weight: 700; }
.sub { display: block; font-size: 7.3pt; color: #6b7280; }
.forte { font-weight: 700; }
.bom { color: #15803d; }
.ruim { color: #b91c1c; }
.apagado { color: #6b7280; }
.texto { white-space: pre-wrap; padding: 6pt 8pt; border: 1px solid #e5e7eb; border-radius: 3pt; font-size: 9pt; }
.nota { margin-top: 4pt; font-size: 7.3pt; color: #6b7280; }
.aviso { padding: 5pt 7pt; border: 1px solid #fca5a5; border-radius: 3pt; color: #b91c1c; font-weight: 600; }
`;

// Um quadro só, reaproveitado: removê-lo com o diálogo de impressão aberto cancelaria a
// impressão em alguns navegadores.
let quadro: { iframe: HTMLIFrameElement; raiz: Root | null } | null = null;

// Texto dentro de uma string CSS (aspas, barras e "<" escapados).
const texto = (s: string) =>
  s
    .replace(/[\\"]/g, "\\$&")
    .replace(/</g, "\\3C ")
    .replace(/[\r\n]+/g, " ");
const html = (s: string) =>
  s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

/**
 * Abre a impressão do navegador com o relatório.
 * `titulo` vira o nome sugerido ao salvar em PDF; `rodape`, o texto no pé de cada página.
 */
export async function imprimirRelatorio(titulo: string, rodape: string, relatorio: ReactElement) {
  if (!quadro || !quadro.iframe.isConnected) {
    const iframe = document.createElement("iframe");
    iframe.title = "Impressão do relatório";
    iframe.setAttribute("aria-hidden", "true");
    iframe.tabIndex = -1;
    iframe.style.cssText = "position:fixed;right:0;bottom:0;width:0;height:0;border:0";
    document.body.appendChild(iframe);
    quadro = { iframe, raiz: null };
  }
  quadro.raiz?.unmount();
  quadro.raiz = null;
  const doc = quadro.iframe.contentDocument;
  const janela = quadro.iframe.contentWindow;
  if (!doc || !janela) throw new Error("Não foi possível preparar a impressão.");

  doc.open();
  doc.write(`<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><title>${html(titulo)}</title>
<style>${estilo(texto(rodape))}</style>
</head><body><div id="relatorio"></div></body></html>`);
  doc.close();
  const alvo = doc.getElementById("relatorio");
  if (!alvo) throw new Error("Não foi possível preparar a impressão.");
  const raiz = createRoot(alvo);
  quadro.raiz = raiz;
  flushSync(() => raiz.render(relatorio));
  await doc.fonts?.ready;
  janela.focus();
  janela.print();
}
