import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Calculator, Check, Lightbulb, Percent } from "lucide-react";
import {
  Campo,
  Carregando,
  Indicador,
  Mensagem,
  NumeroInput,
  Secao,
  Titulo,
  classeBotao,
} from "@/components/base";
import { LoadingButton } from "@/components/comum/LoadingButton";
import { notify } from "@/components/comum/notify";
import { mensagemDeErro } from "@/lib/api";
import {
  CHAVES_PCT,
  ROTULO_PCT,
  analisarPreco,
  precoSugerido,
  somaPercentuais,
  type ChavePct,
} from "@/lib/calculo";
import { useParametros, useSalvarParametros, type Parametros } from "@/lib/dados";
import { moeda, numero, pct } from "@/lib/formato";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_app/parametros")({
  head: () => ({ meta: [{ title: "Parâmetros de preço — Ficha Técnica" }] }),
  component: PaginaParametros,
});

function PaginaParametros() {
  const parametros = useParametros();
  if (parametros.isLoading) return <Carregando />;
  if (parametros.error) return <Mensagem tipo="erro">{mensagemDeErro(parametros.error)}</Mensagem>;
  return <Formulario inicial={parametros.data!} />;
}

const EXPLICA: Record<ChavePct, string> = {
  impostosPct: "Simples Nacional, ICMS, PIS/Cofins… o que incide sobre o faturamento.",
  cartaoPct: "Taxa média das maquininhas, PIX e aplicativos de entrega.",
  comissaoPct: "Comissão de vendedores ou garçons sobre a venda.",
  outrasPct: "Embalagem de entrega, royalties, outras despesas que crescem com a venda.",
  despesasAdmPct: "Aluguel, salários, energia… as despesas fixas como % do faturamento.",
  margemPct: "Lucro que deve sobrar depois de pagar tudo acima.",
};

function Formulario({ inicial }: { inicial: Parametros }) {
  const salvar = useSalvarParametros();
  const [p, setP] = useState<Parametros>(inicial);
  const [erro, setErro] = useState("");
  const [custoExemplo, setCustoExemplo] = useState<number | null>(10);

  const set = (k: keyof Parametros, v: number | null) => setP((x) => ({ ...x, [k]: v }));
  const pcts = Object.fromEntries(CHAVES_PCT.map((k) => [k, p[k] ?? 0])) as Record<
    ChavePct,
    number
  >;
  const soma = somaPercentuais(pcts);
  const sugestaoAdm =
    p.despesasFixasMes && p.faturamentoMes && p.faturamentoMes > 0
      ? (p.despesasFixasMes / p.faturamentoMes) * 100
      : null;

  const custo = custoExemplo ?? 0;
  const sug = precoSugerido(custo, pcts);
  const ingenuo = custo * (1 + soma / 100);
  const resIngenuo = analisarPreco(ingenuo, custo, pcts);

  const gravar = async () => {
    setErro("");
    try {
      await salvar.mutateAsync({ ...p, ...pcts });
      notify.success("Parâmetros salvos", "As fichas sem valor próprio já usam os novos.");
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  return (
    <div className="space-y-5">
      <Titulo
        titulo="Parâmetros de preço"
        descricao="Percentuais padrão da loja, todos sobre o preço de venda. Cada ficha pode usar valores próprios."
        acoes={
          <LoadingButton
            variant="brand"
            onClick={gravar}
            disabled={soma >= 100}
            loading={salvar.isPending}
            loadingText="Salvando…"
            icon={<Check />}
          >
            Salvar parâmetros
          </LoadingButton>
        }
      />
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}

      <div className="grid items-start gap-5 xl:grid-cols-[1fr_420px]">
        <div className="space-y-5">
          <Secao
            rotulo="Percentuais padrão"
            descricao="Sobre o preço de venda"
            icone={Percent}
            destaque
          >
            <div className="divide-y divide-[#eef0f7]">
              {CHAVES_PCT.map((k) => (
                <div key={k} className="grid grid-cols-[1fr_130px] items-center gap-4 px-5 py-3">
                  <div>
                    <div
                      className={cn(
                        "text-ui text-brand-ink",
                        k === "margemPct" ? "font-semibold" : "font-medium",
                      )}
                    >
                      {ROTULO_PCT[k]}
                    </div>
                    <div className="text-meta text-brand-subtle">{EXPLICA[k]}</div>
                  </div>
                  <NumeroInput
                    valor={p[k]}
                    onChange={(v) => set(k, v)}
                    sufixo="%"
                    casas={3}
                    ariaLabel={ROTULO_PCT[k]}
                  />
                </div>
              ))}
              <div className="flex items-center justify-between bg-[#f6f7fb] px-5 py-3">
                <span className="text-meta font-semibold text-brand-muted">
                  Soma (precisa ficar abaixo de 100%)
                </span>
                <span
                  className={cn(
                    "text-title-sm font-semibold tabular-nums",
                    soma >= 100 ? "text-destructive" : "text-brand-navy",
                  )}
                >
                  {pct(soma, 2)}
                </span>
              </div>
            </div>
          </Secao>

          <Secao
            rotulo="Despesas administrativas em %"
            descricao="Calcule a partir das despesas fixas do mês"
            icone={Calculator}
          >
            <div className="grid items-end gap-4 px-5 py-4 sm:grid-cols-[1fr_1fr_auto]">
              <Campo rotulo="Despesas fixas do mês (R$)">
                <NumeroInput
                  valor={p.despesasFixasMes}
                  onChange={(v) => set("despesasFixasMes", v)}
                  casas={2}
                  ariaLabel="Despesas fixas do mês"
                />
              </Campo>
              <Campo rotulo="Faturamento médio do mês (R$)">
                <NumeroInput
                  valor={p.faturamentoMes}
                  onChange={(v) => set("faturamentoMes", v)}
                  casas={2}
                  ariaLabel="Faturamento do mês"
                />
              </Campo>
              <button
                disabled={sugestaoAdm === null}
                onClick={() =>
                  set(
                    "despesasAdmPct",
                    sugestaoAdm === null ? null : Math.round(sugestaoAdm * 1000) / 1000,
                  )
                }
                className={classeBotao("contorno")}
              >
                Usar {sugestaoAdm === null ? "—" : pct(sugestaoAdm, 2)}
              </button>
            </div>
            <div className="border-t border-[#eef0f7] bg-[#fafbfe] px-5 py-2.5 text-meta text-brand-subtle">
              Despesas fixas ÷ faturamento = parte de cada venda que paga a estrutura da loja.
            </div>
          </Secao>
        </div>

        <Secao
          rotulo="Por que dividir e não somar"
          descricao="Exemplo com o custo que quiser"
          icone={Lightbulb}
        >
          <div className="px-5 py-4">
            <Campo rotulo="Custo de uma unidade (R$)" className="w-48">
              <NumeroInput
                valor={custoExemplo}
                onChange={setCustoExemplo}
                casas={4}
                ariaLabel="Custo de exemplo"
              />
            </Campo>
          </div>
          <div className="grid grid-cols-2 divide-x divide-[#eef0f7] border-t border-[#eef0f7]">
            <Indicador
              rotulo="Preço sugerido (dividindo)"
              valor={sug.viavel ? moeda(sug.preco) : "inviável"}
              tom={sug.viavel ? "marca" : "ruim"}
              grande
              detalhe={
                sug.viavel
                  ? `custo ÷ (1 − ${pct(soma, 2)}) → lucro ${pct(pcts.margemPct)}`
                  : "soma ≥ 100%"
              }
            />
            <Indicador
              rotulo="Somando ao custo"
              valor={moeda(ingenuo)}
              tom="apagado"
              grande
              detalhe={
                resIngenuo
                  ? `custo × ${numero(1 + soma / 100, 2, 4)} → lucro de só ${pct(resIngenuo.lucroPct)}`
                  : undefined
              }
            />
          </div>
          <div className="border-t border-[#eef0f7] bg-[#fafbfe] px-5 py-3 text-meta leading-relaxed text-brand-subtle">
            Impostos, taxas, comissões, despesas e lucro são cobrados sobre o preço de venda, não
            sobre o custo. Somar os percentuais ao custo dá um preço menor e a margem real fica
            abaixo da desejada.
          </div>
        </Secao>
      </div>
    </div>
  );
}
