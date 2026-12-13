// Estado que sobrevive ao recarregar a página (salvo no localStorage). Ex.: barra lateral recolhida.

import { useCallback, useState } from "react";

const PREFIXO = "beijaflorficha.";

function ler<T>(chave: string): T | null {
  try {
    const bruto = localStorage.getItem(PREFIXO + chave);
    return bruto === null ? null : (JSON.parse(bruto) as T);
  } catch {
    return null;
  }
}

export function useEstadoSalvo<T>(chave: string, inicial: T) {
  const [valor, setValor] = useState<T>(() =>
    typeof window === "undefined" ? inicial : (ler<T>(chave) ?? inicial),
  );

  const atualizar = useCallback(
    (proximo: T | ((atual: T) => T)) => {
      setValor((atual) => {
        const novo = typeof proximo === "function" ? (proximo as (atual: T) => T)(atual) : proximo;
        try {
          localStorage.setItem(PREFIXO + chave, JSON.stringify(novo));
        } catch {
          /* sem storage: vale só nesta sessão */
        }
        return novo;
      });
    },
    [chave],
  );

  return [valor, atualizar] as const;
}
