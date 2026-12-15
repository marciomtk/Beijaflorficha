// Peças dos relatórios impressos (ver src/lib/imprimir.ts): só HTML simples com as classes
// do estilo de impressão — nada do Tailwind da tela, que não existe no quadro da impressão.

import type { ReactNode } from "react";

export type Tom = "bom" | "ruim" | "apagado" | "normal";

export function Cabecalho({
  loja,
  titulo,
  assunto,
  selo,
  emitidoEm,
}: {
  loja: string;
  titulo: string;
  assunto: ReactNode;
  selo?: string | undefined;
  emitidoEm: string;
}) {
  return (
    <header className="cabecalho">
      <div>
        <div className="loja">{loja}</div>
        <h1>{titulo}</h1>
        <div className="assunto">
          {assunto}
          {selo && <span className="selo">{selo}</span>}
        </div>
      </div>
      <div className="emissao">
        Emitido em
        <br />
        {emitidoEm}
      </div>
    </header>
  );
}

export function Secao({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section>
      <h2>{titulo}</h2>
      {children}
    </section>
  );
}

export type Quadro = {
  rotulo: string;
  valor: ReactNode;
  detalhe?: ReactNode;
  tom?: Tom;
  grande?: boolean;
  /** Quantas colunas o quadro ocupa (1 por padrão). */
  largura?: number;
};

/** Grade de valores (rótulo, valor, detalhe), `colunas` por linha. */
export function Quadros({ itens, colunas = 4 }: { itens: Quadro[]; colunas?: number }) {
  return (
    <div className="quadros" style={{ gridTemplateColumns: `repeat(${colunas}, minmax(0, 1fr))` }}>
      {itens.map((q) => (
        <div
          key={q.rotulo}
          style={q.largura && q.largura > 1 ? { gridColumn: `span ${q.largura}` } : undefined}
        >
          <div className="rotulo">{q.rotulo}</div>
          <div
            className={["valor", q.grande ? "grande" : "", q.tom && q.tom !== "normal" ? q.tom : ""]
              .filter(Boolean)
              .join(" ")}
          >
            {q.valor}
          </div>
          {q.detalhe && <div className="detalhe">{q.detalhe}</div>}
        </div>
      ))}
    </div>
  );
}
