import { Link, createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ArrowLeft, Check, RotateCcw } from "lucide-react";
import {
  Campo,
  Carregando,
  Indicador,
  Mensagem,
  NumeroInput,
  Secao,
  Vazio,
  classeBotao,
  corTom,
  tomVariacao,
} from "@/components/base";
import { mensagemDeErro } from "@/lib/api";
import { custoUnitarioErp, resultadoProducao } from "@/lib/calculo";
import { useFichas, useRegistrarProducao, type FichaLista } from "@/lib/dados";
import { hojeIso, moeda, moedaUnitaria, numero, pct } from "@/lib/formato";
import { cn } from "@/lib/utils";

type Busca = { fichaId?: string };

export const Route = createFileRoute("/_app/producoes/nova")({
  head: () => ({ meta: [{ title: "Registrar produção — Ficha Técnica" }] }),
  validateSearch: (s: Record<string, unknown>): Busca =>
    typeof s["fichaId"] === "string" ? { fichaId: s["fichaId"] } : {},
  component: NovaProducao,
});

function NovaProducao() {
  const { fichaId } = Route.useSearch();
  const navigate = useNavigate();
  const fichas = useFichas();
  const ativas = (fichas.data ?? []).filter((f) => f.ativo && f.itens.length > 0);
  const ficha = ativas.find((f) => f.id === fichaId);

  return (
    <div className="space-y-6">
      <div>
        <Link
          to="/producoes"
          className="flex items-center gap-1.5 font-mono text-[11px] text-muted-foreground hover:text-primary"
        >
          <ArrowLeft size={12} /> PRODUÇÕES
        </Link>
        <h2 className="mt-1 font-mono text-lg font-bold tracking-[0.15em]">REGISTRAR PRODUÇÃO</h2>
        <p className="text-sm text-muted-foreground">
          As quantidades começam pelas previstas na ficha: ajuste o que foi consumido de verdade e
          quanto rendeu.
        </p>
      </div>

      {fichas.isLoading && <Carregando />}
      {fichas.error && <Mensagem tipo="erro">{mensagemDeErro(fichas.error)}</Mensagem>}

      {fichas.data && (
        <Secao rotulo="01 · Ficha técnica" destaque>
          <div className="px-5 py-4">
            {ativas.length === 0 ? (
              <Vazio>Nenhuma ficha ativa com insumos. Cadastre uma ficha primeiro.</Vazio>
            ) : (
              <Campo rotulo="Produto produzido">
                <select
                  className="field-tech w-full max-w-xl"
                  value={ficha?.id ?? ""}
                  onChange={(e) =>
                    navigate({
                      to: "/producoes/nova",
                      search: e.target.value ? { fichaId: e.target.value } : {},
                      replace: true,
                    })
                  }
                >
                  <option value="">Escolha a ficha…</option>
                  {ativas.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.produtoCodigo} · {f.nome} (rende {numero(f.rendimento)}{" "}
                      {f.unidadeRendimento})
                    </option>
                  ))}
                </select>
              </Campo>
            )}
          </div>
        </Secao>
      )}

      {ficha && <Formulario key={ficha.id} ficha={ficha} />}
    </div>
  );
}

function Formulario({ ficha }: { ficha: FichaLista }) {
  const navigate = useNavigate();
  const registrar = useRegistrarProducao();
  const [data, setData] = useState(hojeIso());
  const [lotes, setLotes] = useState<number | null>(1);
  const [produzida, setProduzida] = useState<number | null>(null);
  // Consumo real digitado por insumo; ausente = igual ao previsto.
  const [reais, setReais] = useState<Record<string, number | null>>({});
  const [observacoes, setObservacoes] = useState("");
  const [erro, setErro] = useState("");

  const n = lotes && lotes > 0 ? lotes : 0;
  const prevista = ficha.rendimento * n;

  const itens = useMemo(
    () =>
      ficha.itens.map((i) => {
        const custoUnit = custoUnitarioErp(i);
        const qtdPrevista = i.quantidade * n;
        const digitado = reais[i.id];
        const qtdReal = digitado === undefined ? qtdPrevista : (digitado ?? 0);
        const fator = i.fatorConversao > 0 ? i.fatorConversao : 1;
        return {
          ...i,
          custoUnit,
          qtdPrevista,
          qtdReal,
          editado: digitado !== undefined,
          custoPrevisto: (qtdPrevista / fator) * custoUnit,
          custoReal: (qtdReal / fator) * custoUnit,
        };
      }),
    [ficha.itens, n, reais],
  );

  const custoPrevisto = itens.reduce((s, i) => s + i.custoPrevisto, 0);
  const custoReal = itens.reduce((s, i) => s + i.custoReal, 0);
  const qtdProduzida = produzida ?? prevista;
  const res = resultadoProducao({
    quantidadePrevista: prevista,
    quantidadeProduzida: qtdProduzida,
    custoPrevisto,
    custoReal,
  });
  const un = ficha.unidadeRendimento;

  const salvar = async () => {
    setErro("");
    if (!(n > 0)) return setErro("Informe quantos lotes foram produzidos.");
    if (!data) return setErro("Informe a data da produção.");
    try {
      const p = await registrar.mutateAsync({
        fichaId: ficha.id,
        data,
        lotes: n,
        quantidadeProduzida: qtdProduzida,
        observacoes: observacoes.trim() || null,
        itens: itens.map((i) => ({ fichaItemId: i.id, quantidadeReal: i.qtdReal })),
      });
      await navigate({ to: "/producoes/$id", params: { id: p.id } });
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  return (
    <>
      <Secao rotulo="02 · Produção">
        <div className="grid gap-4 px-5 py-4 sm:grid-cols-[160px_120px_200px_1fr]">
          <Campo rotulo="Data">
            <input
              type="date"
              className="field-tech w-full"
              value={data}
              max={hojeIso()}
              onChange={(e) => setData(e.target.value)}
            />
          </Campo>
          <Campo rotulo="Lotes" dica={`ficha rende ${numero(ficha.rendimento)} ${un} por lote`}>
            <NumeroInput valor={lotes} onChange={setLotes} ariaLabel="Lotes" />
          </Campo>
          <Campo
            rotulo={`Quantidade produzida (${un})`}
            dica={`previsto: ${numero(prevista)} ${un}`}
          >
            <NumeroInput
              valor={produzida}
              onChange={setProduzida}
              placeholder={numero(prevista)}
              ariaLabel="Quantidade produzida"
            />
          </Campo>
          <Campo rotulo="Observações">
            <input
              className="field-tech w-full"
              maxLength={5000}
              value={observacoes}
              placeholder="Ex.: forno desregulado, farinha de outro fornecedor…"
              onChange={(e) => setObservacoes(e.target.value)}
            />
          </Campo>
        </div>
      </Secao>

      <Secao
        rotulo="03 · Consumo de insumos · previsto × real"
        direita={
          Object.keys(reais).length > 0 && (
            <button
              onClick={() => setReais({})}
              className="flex items-center gap-1 font-mono text-[11px] text-muted-foreground hover:text-primary"
            >
              <RotateCcw size={11} /> voltar tudo ao previsto
            </button>
          )
        }
      >
        <div className="overflow-x-auto">
          <table className="w-full font-mono text-xs">
            <thead>
              <tr className="border-b border-border text-left">
                {["Insumo", "Previsto", "Real", "Diferença", "Custo previsto", "Custo real"].map(
                  (h, i) => (
                    <th
                      key={h}
                      className={cn("label-tech px-4 py-2.5 font-normal", i > 0 && "text-right")}
                    >
                      {h}
                    </th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {itens.map((i) => {
                const dif =
                  i.qtdPrevista > 0 ? ((i.qtdReal - i.qtdPrevista) / i.qtdPrevista) * 100 : null;
                return (
                  <tr key={i.id} className="border-b border-border/60 hover:bg-sunken/60">
                    <td className="px-4 py-2">
                      {i.produtoCodigo !== null && (
                        <span className="text-primary/80">{i.produtoCodigo} </span>
                      )}
                      {i.descricao}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                      {numero(i.qtdPrevista)} {i.unidade}
                    </td>
                    <td className="w-40 px-4 py-1.5">
                      <div className="flex items-center gap-1.5">
                        <NumeroInput
                          className="flex-1"
                          valor={i.editado ? (reais[i.id] ?? null) : i.qtdPrevista}
                          onChange={(v) => setReais((r) => ({ ...r, [i.id]: v }))}
                          ariaLabel={`Consumo real de ${i.descricao}`}
                        />
                        <span className="w-8 text-muted-foreground">{i.unidade}</span>
                      </div>
                    </td>
                    <td
                      className={cn(
                        "px-4 py-2 text-right tabular-nums",
                        corTom[tomVariacao(dif, false)],
                      )}
                    >
                      {pct(dif, 1, true)}
                    </td>
                    <td className="px-4 py-2 text-right tabular-nums text-muted-foreground">
                      {moeda(i.custoPrevisto, i.custoPrevisto < 0.1 && i.custoPrevisto > 0 ? 4 : 2)}
                    </td>
                    <td className="px-4 py-2 text-right font-bold tabular-nums">
                      {moeda(i.custoReal, i.custoReal < 0.1 && i.custoReal > 0 ? 4 : 2)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-t border-border bg-sunken">
                <td colSpan={4} className="label-tech px-4 py-2.5 text-right">
                  Custo do lote
                </td>
                <td className="px-4 py-2.5 text-right tabular-nums">{moeda(custoPrevisto)}</td>
                <td className="px-4 py-2.5 text-right text-sm font-bold tabular-nums">
                  {moeda(custoReal)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
        <div className="border-t border-border px-4 py-2 font-mono text-[10.5px] text-muted-foreground">
          Custos de hoje (última importação do ERP). Ao salvar, o custo de cada insumo fica guardado
          com a produção — importações futuras não mudam este histórico.
        </div>
      </Secao>

      <Secao rotulo="04 · Resultado · previsto × realizado" destaque>
        <div className="grid grid-cols-2 divide-x divide-y divide-border md:grid-cols-4 md:divide-y-0">
          <Indicador
            rotulo={`Rendimento (${un})`}
            valor={`${numero(qtdProduzida)} / ${numero(prevista)}`}
            detalhe={`${pct(res.variacaoRendimentoPct, 1, true)} sobre o previsto`}
            tom={tomVariacao(res.variacaoRendimentoPct, true)}
          />
          <Indicador
            rotulo="Perda de rendimento"
            valor={pct(res.perdaPct)}
            tom={res.perdaPct ? "ruim" : "apagado"}
          />
          <Indicador
            rotulo={`Custo por ${un}`}
            valor={moedaUnitaria(res.custoUnitarioReal)}
            detalhe={`previsto ${moedaUnitaria(res.custoUnitarioPrevisto)}`}
            tom={tomVariacao(res.variacaoCustoUnitarioPct, false)}
            grande
          />
          <Indicador
            rotulo="Variação do custo por unidade"
            valor={pct(res.variacaoCustoUnitarioPct, 1, true)}
            detalhe={`consumo ${pct(res.variacaoConsumoPct, 1, true)}`}
            tom={tomVariacao(res.variacaoCustoUnitarioPct, false)}
          />
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-border px-5 py-3">
          <div className="min-w-0 flex-1">{erro && <Mensagem tipo="erro">{erro}</Mensagem>}</div>
          <button
            onClick={salvar}
            disabled={registrar.isPending}
            className={classeBotao("primario", "px-5")}
          >
            <Check size={13} /> {registrar.isPending ? "SALVANDO…" : "SALVAR PRODUÇÃO"}
          </button>
        </div>
      </Secao>
    </>
  );
}
