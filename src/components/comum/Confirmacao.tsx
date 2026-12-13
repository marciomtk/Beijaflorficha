// Confirmação de ação destrutiva (excluir), no lugar do window.confirm:
//   const { confirmar, dialogo } = useConfirmacao();
//   if (!(await confirmar({ titulo, descricao, botao: "Excluir" }))) return;
//   …e renderize {dialogo} na tela.

import { useRef, useState, type ReactNode } from "react";
import { Trash2 } from "lucide-react";
import { Modal, ModalHeader } from "@/components/comum/Modal";
import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";

type Pedido = { titulo: string; descricao?: ReactNode; botao?: string };

export function useConfirmacao() {
  const [aberto, setAberto] = useState(false);
  // Mantém o texto enquanto o modal anima a saída.
  const [pedido, setPedido] = useState<Pedido | null>(null);
  const resolver = useRef<((ok: boolean) => void) | null>(null);

  const confirmar = (p: Pedido) =>
    new Promise<boolean>((resolve) => {
      resolver.current?.(false);
      resolver.current = resolve;
      setPedido(p);
      setAberto(true);
    });

  const fechar = (ok: boolean) => {
    resolver.current?.(ok);
    resolver.current = null;
    setAberto(false);
  };

  const dialogo = (
    <Modal open={aberto} onOpenChange={(a) => !a && fechar(false)}>
      {pedido && (
        <>
          <ModalHeader
            title={pedido.titulo}
            {...(pedido.descricao ? { description: pedido.descricao } : {})}
            icon={Trash2}
            tone="danger"
          />
          <DialogFooter className="sm:justify-center">
            <Button variant="outline" size="lg" onClick={() => fechar(false)}>
              Cancelar
            </Button>
            <Button variant="destructive" size="lg" onClick={() => fechar(true)}>
              {pedido.botao ?? "Excluir"}
            </Button>
          </DialogFooter>
        </>
      )}
    </Modal>
  );

  return { confirmar, dialogo };
}
