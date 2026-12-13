// Tema claro (padrão) ou escuro. A escolha fica no localStorage e é aplicada como a classe
// "dark" no <html>; o script SCRIPT_TEMA roda no <head> para não piscar o tema errado.

import { useEffect, useState } from "react";

export type Tema = "claro" | "escuro";

const CHAVE = "beijaflorficha.tema";

export const SCRIPT_TEMA = `try{if(localStorage.getItem("${CHAVE}")==="escuro")document.documentElement.classList.add("dark")}catch(e){}`;

function aplicar(tema: Tema) {
  document.documentElement.classList.toggle("dark", tema === "escuro");
  try {
    localStorage.setItem(CHAVE, tema);
  } catch {
    /* sem storage: vale só nesta sessão */
  }
}

export function useTema() {
  const [tema, setTema] = useState<Tema>("claro");
  useEffect(
    () => setTema(document.documentElement.classList.contains("dark") ? "escuro" : "claro"),
    [],
  );
  const alternar = () => {
    const novo: Tema = tema === "escuro" ? "claro" : "escuro";
    aplicar(novo);
    setTema(novo);
  };
  return { tema, alternar };
}
