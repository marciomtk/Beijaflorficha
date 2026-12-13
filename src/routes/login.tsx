import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useState } from "react";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { entrar, lerSessao, mensagemDeErro } from "@/lib/api";

export const Route = createFileRoute("/login")({
  // A sessão fica no navegador: esta tela só roda no cliente.
  ssr: false,
  head: () => ({ meta: [{ title: "Entrar — Ficha Técnica" }] }),
  beforeLoad: () => {
    if (lerSessao()) throw redirect({ to: "/" });
  },
  component: Login,
});

function Login() {
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrar, setMostrar] = useState(false);
  const [manter, setManter] = useState(false);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      await entrar(usuario.trim(), senha, manter);
      await router.navigate({ to: "/" });
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center px-4 text-foreground">
      <form onSubmit={enviar} className="w-full max-w-sm border border-border bg-card">
        <div className="bg-brand px-6 py-5 text-brand-foreground">
          <h1 className="font-mono text-lg font-bold tracking-[0.2em] text-white">FICHA TÉCNICA</h1>
          <p className="mt-1 text-sm text-brand-foreground/70">
            Produção e formação de preço · Beija-Flor
          </p>
        </div>
        <div className="space-y-4 px-6 py-5">
          <p className="font-mono text-[11px] leading-relaxed text-muted-foreground">
            Entre com o usuário administrador do painel da loja (BFStore).
          </p>
          <label className="block">
            <span className="label-tech mb-1.5 block">Usuário</span>
            <input
              className="field-tech w-full"
              autoFocus
              autoComplete="username"
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
            />
          </label>
          <label className="block">
            <span className="label-tech mb-1.5 block">Senha</span>
            <div className="relative">
              <input
                className="field-tech w-full pr-8"
                type={mostrar ? "text" : "password"}
                autoComplete="current-password"
                value={senha}
                onChange={(e) => setSenha(e.target.value)}
              />
              <button
                type="button"
                onClick={() => setMostrar(!mostrar)}
                className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                aria-label="Mostrar senha"
              >
                {mostrar ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </label>
          <label className="flex cursor-pointer items-center gap-2 font-mono text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={manter}
              onChange={(e) => setManter(e.target.checked)}
              className="accent-primary"
            />
            Manter conectado neste computador
          </label>
          {erro && <div className="font-mono text-xs text-destructive">ERRO · {erro}</div>}
          <button
            type="submit"
            disabled={!usuario.trim() || !senha || enviando}
            className="flex h-9 w-full items-center justify-center gap-2 bg-primary font-mono text-xs font-bold tracking-[0.15em] text-primary-foreground transition hover:brightness-110 disabled:opacity-40"
          >
            <LogIn size={13} /> {enviando ? "ENTRANDO…" : "ENTRAR"}
          </button>
        </div>
      </form>
    </div>
  );
}
