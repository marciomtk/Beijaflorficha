import { createFileRoute, redirect, useRouter } from "@tanstack/react-router";
import { useLayoutEffect, useState } from "react";
import { CircleCheck, LogIn, UserRound } from "lucide-react";
import { LoadingButton } from "@/components/comum/LoadingButton";
import { PasswordField } from "@/components/form/PasswordField";
import { TextField } from "@/components/form/TextField";
import { PainelMarca } from "@/components/login/PainelMarca";
import { Logo } from "@/components/marca";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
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

/** Tempo para ver o "Acesso liberado!" antes de abrir as fichas */
const ESPERA_REDIRECIONAR_MS = 700;

/** Escala fixa das telas de login (html.auth-scale, ver styles.css) enquanto a tela estiver aberta. */
function useEscalaLogin() {
  useLayoutEffect(() => {
    const raiz = document.documentElement;
    raiz.classList.add("auth-scale");
    return () => raiz.classList.remove("auth-scale");
  }, []);
}

function Login() {
  useEscalaLogin();
  const router = useRouter();
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [manter, setManter] = useState(false);
  const [erro, setErro] = useState("");
  const [faltando, setFaltando] = useState<{
    usuario?: string | undefined;
    senha?: string | undefined;
  }>({});
  const [enviando, setEnviando] = useState(false);
  const [liberado, setLiberado] = useState(false);

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault();
    const vazios = {
      ...(usuario.trim() ? {} : { usuario: "Informe o usuário" }),
      ...(senha ? {} : { senha: "Informe a senha" }),
    };
    setFaltando(vazios);
    setErro("");
    if (vazios.usuario || vazios.senha) return;
    setEnviando(true);
    try {
      await entrar(usuario.trim(), senha, manter);
      setLiberado(true);
      window.setTimeout(() => void router.navigate({ to: "/" }), ESPERA_REDIRECIONAR_MS);
    } catch (err) {
      setErro(mensagemDeErro(err));
    } finally {
      setEnviando(false);
    }
  };

  return (
    <div className="flex min-h-dvh items-center bg-[#e8ebfb] bg-[radial-gradient(60%_50%_at_0%_0%,#f1f3fe_0%,transparent_60%),radial-gradient(50%_60%_at_100%_100%,#dfe4fb_0%,transparent_60%)] p-3 sm:p-5 lg:p-6">
      <div className="relative isolate mx-auto flex w-full max-w-[96rem] overflow-hidden rounded-[1.75rem] bg-white shadow-[0_30px_70px_-28px_rgba(16,28,69,0.35)] ring-1 ring-[#dfe3f6]/70 lg:min-h-[min(calc(100dvh-3rem),50rem)]">
        <PainelMarca className="hidden flex-1 lg:flex" />

        <main className="relative z-10 flex w-full min-w-0 items-center justify-center bg-white px-4 py-10 sm:px-10 lg:-ml-[1.75rem] lg:w-[45.8%] lg:shrink-0 lg:rounded-l-[1.75rem] lg:px-[3.4rem] lg:py-[1.75rem]">
          <div className="w-full max-w-[36rem] min-w-0 motion-safe:animate-fade-up">
            <div className="flex flex-col items-center text-center">
              <Logo tamanho="lg" />
              <h1 className="mt-[1.6rem] text-[2rem] leading-tight font-medium tracking-[-0.015em] text-brand-navy">
                Bem-vindo de volta!
              </h1>
              <p className="mt-[0.3rem] text-[1.25rem] leading-snug text-brand-muted">
                Entre com o administrador do painel da loja (BFStore)
              </p>
            </div>

            <form
              onSubmit={enviar}
              noValidate
              className="mt-[1.9rem]"
              aria-label="Formulário de login"
            >
              <div className="flex flex-col gap-[1.15rem]">
                <TextField
                  name="usuario"
                  label="Usuário"
                  icon={UserRound}
                  fieldSize="lg"
                  placeholder="Usuário do painel da loja"
                  autoComplete="username"
                  autoCapitalize="none"
                  spellCheck={false}
                  autoFocus
                  value={usuario}
                  error={faltando.usuario ?? null}
                  invalid={Boolean(erro)}
                  disabled={liberado}
                  onChange={(e) => {
                    setUsuario(e.target.value);
                    setFaltando((f) => ({ ...f, usuario: undefined }));
                  }}
                />
                <PasswordField
                  name="senha"
                  label="Senha"
                  fieldSize="lg"
                  placeholder="Sua senha"
                  autoComplete="current-password"
                  value={senha}
                  error={faltando.senha ?? (erro || null)}
                  disabled={liberado}
                  onChange={(e) => {
                    setSenha(e.target.value);
                    setFaltando((f) => ({ ...f, senha: undefined }));
                  }}
                />
              </div>

              <div className="mt-[1.3rem] flex items-center gap-[0.85rem]">
                <Checkbox
                  id="manter-conectado"
                  checked={manter}
                  onCheckedChange={(v) => setManter(v === true)}
                  className="size-[1.75rem] rounded-[0.4rem]"
                />
                <Label
                  htmlFor="manter-conectado"
                  className="cursor-pointer text-[1.18rem] font-normal text-brand-ink"
                >
                  Manter conectado neste computador
                </Label>
              </div>

              <LoadingButton
                type="submit"
                variant={liberado ? "success" : "brand"}
                size="xl"
                className="mt-[1.7rem] h-[3.6rem] w-full text-[1.3rem] font-medium"
                loading={enviando}
                loadingText="Entrando…"
                disabled={enviando || liberado}
                icon={liberado ? <CircleCheck aria-hidden="true" /> : <LogIn aria-hidden="true" />}
              >
                {liberado ? "Acesso liberado!" : "Entrar"}
              </LoadingButton>

              <p className="mt-[1.7rem] text-center text-[1.05rem] text-brand-muted">
                Use o mesmo login do painel administrativo da sua loja no BFStore.
              </p>
            </form>
            {/* Versão (campo "version" do package.json): o suporte sabe qual versão a pessoa está usando */}
            <p className="mt-[1.5rem] text-center text-[0.95rem] text-brand-muted/80 tabular-nums">
              Versão {__APP_VERSION__}
            </p>
          </div>
        </main>
      </div>
    </div>
  );
}
