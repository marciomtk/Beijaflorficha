// Impressão dos relatórios da ficha técnica e da produção: busca os dados atuais do
// registro (não o que está na tela) e manda o relatório para a impressão.

import { useQueryClient } from "@tanstack/react-query";
import { createElement, useRef, useState, type ReactElement } from "react";
import { notify } from "@/components/comum/notify";
import { RelatorioFicha } from "@/components/relatorios/RelatorioFicha";
import { RelatorioProducao } from "@/components/relatorios/RelatorioProducao";
import { mensagemDeErro } from "./api";
import { consultaFicha, consultaParametros, consultaProducao, consultaSessao } from "./dados";
import { data } from "./formato";
import { imprimirRelatorio } from "./imprimir";

const agora = () => new Date().toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });

type Montado = { titulo: string; rodape: string; relatorio: ReactElement };

/** `imprimindo`: a chave do que está sendo preparado ("ficha:<id>" / "producao:<id>"). */
export function useImpressao() {
  const qc = useQueryClient();
  const [imprimindo, setImprimindo] = useState<string | null>(null);
  const ocupado = useRef(false);

  async function executar(chave: string, montar: () => Promise<Montado>) {
    if (ocupado.current) return;
    ocupado.current = true;
    setImprimindo(chave);
    try {
      const { titulo, rodape, relatorio } = await montar();
      await imprimirRelatorio(titulo, rodape, relatorio);
    } catch (e) {
      notify.error("Não foi possível imprimir", mensagemDeErro(e));
    } finally {
      ocupado.current = false;
      setImprimindo(null);
    }
  }

  const imprimirFicha = (id: string) =>
    executar(`ficha:${id}`, async () => {
      const [ficha, parametros, sessao] = await Promise.all([
        qc.fetchQuery(consultaFicha(id)),
        qc.fetchQuery(consultaParametros()),
        qc.fetchQuery(consultaSessao()),
      ]);
      const emitidoEm = agora();
      const loja = sessao.empresa.nome;
      return {
        titulo: `Ficha técnica ${ficha.produtoCodigo} - ${ficha.nome}`,
        rodape: `${loja} · Ficha técnica ${ficha.produtoCodigo} · emitido em ${emitidoEm}`,
        relatorio: createElement(RelatorioFicha, { ficha, parametros, loja, emitidoEm }),
      };
    });

  const imprimirProducao = (id: string) =>
    executar(`producao:${id}`, async () => {
      const [producao, sessao] = await Promise.all([
        qc.fetchQuery(consultaProducao(id)),
        qc.fetchQuery(consultaSessao()),
      ]);
      const emitidoEm = agora();
      const loja = sessao.empresa.nome;
      return {
        titulo: `Produção ${data(producao.data).replaceAll("/", "-")} - ${producao.nome}`,
        rodape: `${loja} · Produção de ${data(producao.data)} · emitido em ${emitidoEm}`,
        relatorio: createElement(RelatorioProducao, { producao, loja, emitidoEm }),
      };
    });

  return { imprimirFicha, imprimirProducao, imprimindo };
}
