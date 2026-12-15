import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Calculator, Check, Lightbulb, Percent, Plus, Trash2 } from "lucide-react";
import {
  Campo,
  Carregando,
  Indicador,
  Mensagem,
  NumeroInput,
  Secao,
  Titulo,
  classeBotao,
  classeEntrada,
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
  type PctAdicional,
  type Percentuais,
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

const MAX_ADICIONAIS = 20;

/** Id de um percentual adicional (as fichas guardam o valor próprio por ele). */
const novoId = () =>
  typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : `p${Date.now().toString(36)}${Math.random().toString(36).slice(2, 10)}`;

/** Nomes vazios ou repetidos (entre os adicionais e com os percentuais fixos). */
function problemaNosAdicionais(lista: PctAdicional[]): string | null {
  if (lista.some((a) => !a.nome.trim())) return "Dê um nome a cada percentual adicional.";
  const nomes = [...CHAVES_PCT.map((k) => ROTULO_PCT[k]), ...lista.map((a) => a.nome.trim())].map(
    (n) => n.toLocaleLowerCase("pt-BR"),
  );
  const repetido = nomes.find((n, i) => nomes.indexOf(n) !== i);
  return repetido ? `Há dois percentuais com o nome "${repetido}".` : null;
}

function Formulario({ inicial }: { inicial: Parametros }) {
  const salvar = useSalvarParametros();
  const [p, setP] = useState<Parametros>(() => ({
    ...inicial,
    pctsAdicionais: inicial.pctsAdicionais ?? [],
  }));
  const [erro, setErro] = useState("");
  const [custoExemplo, setCustoExemplo] = useState<number | null>(10);
  // O adicional recém-incluído recebe o foco no nome.
  const [incluido, setIncluido] = useState<string | null>(null);

  const set = (k: Exclude<keyof Parametros, "pctsAdicionais">, v: number | null) =>
    setP((x) => ({ ...x, [k]: v }));
  const adicionais = p.pctsAdicionais;
  const setAdicional = (id: string, mudanca: Partial<PctAdicional>) =>
    setP((x) => ({
      ...x,
      pctsAdicionais: x.pctsAdicionais.map((a) => (a.id === id ? { ...a, ...mudanca } : a)),
    }));
  const incluir = () => {
    const id = novoId();
    setP((x) => ({
      ...x,
      pctsAdicionais: [...x.pctsAdicionais, { id, nome: "", pct: 0, tipo: "variavel" }],
    }));
    setIncluido(id);
  };
  const remover = (id: string) =>
    setP((x) => ({ ...x, pctsAdicionais: x.pctsAdicionais.filter((a) => a.id !== id) }));
  const pcts: Percentuais = {
    ...(Object.fromEntries(CHAVES_PCT.map((k) => [k, p[k] ?? 0])) as Record<ChavePct, number>),
    pctsAdicionais: adicionais,
  };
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
    const problema = problemaNosAdicionais(adicionais);
    if (problema) {
      setErro(problema);
      return;
    }
    try {
      await salvar.mutateAsync({
        ...p,
        ...pcts,
        pctsAdicionais: adicionais.map((a) => ({ ...a, nome: a.nome.trim() })),
      });
      notify.success("Parâmetros salvos", "As fichas sem valor próprio já usam os novos.");
    } catch (e) {
      setErro(mensagemDeErro(e));
    }
  };

  const linhaFixa = (k: ChavePct) => (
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
  );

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
              {CHAVES_PCT.filter((k) => k !== "margemPct").map(linhaFixa)}
              {adicionais.map((a) => (
                <div
                  key={a.id}
                  data-adicional
                  className="grid grid-cols-[1fr_130px] items-center gap-4 px-5 py-3"
                >
                  <div className="flex min-w-0 flex-wrap items-center gap-2">
                    <input
                      className={cn(classeEntrada, "min-w-40 flex-1 font-medium")}
                      value={a.nome}
                      maxLength={60}
                      placeholder="Nome (ex.: Frete, Royalties)"
                      aria-label="Nome do percentual adicional"
                      autoFocus={a.id === incluido}
                      onChange={(ev) => setAdicional(a.id, { nome: ev.target.value })}
                    />
                    <select
                      className={cn(classeEntrada, "w-40")}
                      value={a.tipo}
                      aria-label={`Tipo de ${a.nome || "percentual adicional"}`}
                      title="Variável: cresce com a venda. Fixa: estrutura da loja."
                      onChange={(ev) =>
                        setAdicional(a.id, {
                          tipo: ev.target.value === "fixa" ? "fixa" : "variavel",
                        })
                      }
                    >
                      <option value="variavel">Despesa variável</option>
                      <option value="fixa">Despesa fixa</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => remover(a.id)}
                      aria-label={`Remover ${a.nome || "percentual adicional"}`}
                      title="Remover"
                      className={classeBotao(
                        "fantasma",
                        "size-9 shrink-0 p-0 text-brand-muted hover:text-destructive",
                      )}
                    >
                      <Trash2 />
                    </button>
                  </div>
                  <NumeroInput
                    valor={a.pct}
                    onChange={(v) => setAdicional(a.id, { pct: v ?? 0 })}
                    sufixo="%"
                    casas={3}
                    ariaLabel={`Percentual de ${a.nome || "percentual adicional"}`}
                  />
                </div>
              ))}
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 px-5 py-3">
                <button
                  type="button"
                  onClick={incluir}
                  disabled={adicionais.length >= MAX_ADICIONAIS}
                  className={classeBotao("contorno", "h-control-sm px-3")}
                >
                  <Plus /> Incluir percentual
                </button>
                <span className="text-meta text-brand-subtle">
                  Outros custos sobre o preço de venda. Variável cresce com a venda (frete,
                  royalties); fixa paga a estrutura da loja (marketing, sistema).
                </span>
              </div>
              {linhaFixa("margemPct")}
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
