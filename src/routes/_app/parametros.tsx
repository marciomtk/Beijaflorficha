import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Check } from "lucide-react";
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
  const [ok, setOk] = useState(false);
  const [custoExemplo, setCustoExemplo] = useState<number | null>(10);

  const set = (k: keyof Parametros, v: number | null) => {
    setOk(false);
    setP((x) => ({ ...x, [k]: v }));
  };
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
      setOk(true);
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  return (
    <div className="space-y-6">
      <Titulo
        rotulo="04 · Configuração"
        titulo="PARÂMETROS DE PREÇO"
        descricao="Percentuais padrão da loja, todos sobre o preço de venda. Cada ficha pode usar valores próprios."
        acoes={
          <button
            onClick={gravar}
            disabled={salvar.isPending || soma >= 100}
            className={classeBotao("primario", "px-5")}
          >
            <Check size={13} /> {salvar.isPending ? "SALVANDO…" : "SALVAR PARÂMETROS"}
          </button>
        }
      />
      {erro && <Mensagem tipo="erro">{erro}</Mensagem>}
      {ok && (
        <Mensagem tipo="ok">
          Parâmetros salvos. As fichas sem valor próprio já usam os novos.
        </Mensagem>
      )}

      <div className="grid items-start gap-6 xl:grid-cols-[1fr_420px]">
        <div className="space-y-6">
          <Secao rotulo="Percentuais padrão sobre o preço de venda" destaque>
            <div className="divide-y divide-border">
              {CHAVES_PCT.map((k) => (
                <div key={k} className="grid grid-cols-[1fr_120px] items-center gap-4 px-5 py-3">
                  <div>
                    <div className={cn("text-sm", k === "margemPct" && "font-semibold")}>
                      {ROTULO_PCT[k]}
                    </div>
                    <div className="text-xs text-muted-foreground">{EXPLICA[k]}</div>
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
              <div className="flex items-center justify-between bg-sunken px-5 py-3 font-mono text-xs">
                <span className="label-tech">Soma (precisa ficar abaixo de 100%)</span>
                <span
                  className={cn(
                    "text-base font-bold tabular-nums",
                    soma >= 100 && "text-destructive",
                  )}
                >
                  {pct(soma, 2)}
                </span>
              </div>
            </div>
          </Secao>

          <Secao rotulo="Ajuda · despesas administrativas em %">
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
                USAR {sugestaoAdm === null ? "—" : pct(sugestaoAdm, 2)}
              </button>
            </div>
            <div className="border-t border-dashed border-border px-5 py-2 font-mono text-[11px] text-muted-foreground">
              Despesas fixas ÷ faturamento = parte de cada venda que paga a estrutura da loja.
            </div>
          </Secao>
        </div>

        <Secao rotulo="Exemplo · por que dividir e não somar">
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
          <div className="grid grid-cols-2 divide-x divide-border border-t border-border">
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
          <div className="border-t border-dashed border-border px-5 py-3 text-xs text-muted-foreground">
            Impostos, taxas, comissões, despesas e lucro são cobrados sobre o preço de venda, não
            sobre o custo. Somar os percentuais ao custo dá um preço menor e a margem real fica
            abaixo da desejada.
          </div>
        </Secao>
      </div>
    </div>
  );
}
