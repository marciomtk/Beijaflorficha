import { Loader2, Printer } from "lucide-react";
import { classeBotao } from "@/components/base";

/**
 * Botão de imprimir o relatório de um registro. `compacto`: só o ícone, para a linha da
 * grade — o clique e as teclas não chegam à linha (que abriria o registro).
 */
export function BotaoImprimir({
  onImprimir,
  carregando = false,
  rotulo,
  dica = "Imprimir relatório",
  desabilitado = false,
  compacto = false,
}: {
  onImprimir: () => void;
  carregando?: boolean;
  /** Nome acessível (no compacto, ex.: "Imprimir ficha de PÃO FRANCÊS"). */
  rotulo?: string;
  dica?: string;
  desabilitado?: boolean;
  compacto?: boolean;
}) {
  const icone = carregando ? <Loader2 className="animate-spin" /> : <Printer />;
  if (compacto) {
    return (
      <button
        type="button"
        aria-label={rotulo ?? dica}
        title={dica}
        disabled={carregando || desabilitado}
        onClick={(ev) => {
          ev.stopPropagation();
          onImprimir();
        }}
        onKeyDown={(ev) => ev.stopPropagation()}
        className={classeBotao(
          "fantasma",
          "size-control-sm px-0 text-brand-muted hover:bg-[#eef2ff] hover:text-brand-blue",
        )}
      >
        {icone}
      </button>
    );
  }
  return (
    <button
      type="button"
      aria-label={rotulo}
      title={dica}
      disabled={carregando || desabilitado}
      onClick={onImprimir}
      className={classeBotao("contorno")}
    >
      {icone} {carregando ? "Preparando…" : "Imprimir"}
    </button>
  );
}
