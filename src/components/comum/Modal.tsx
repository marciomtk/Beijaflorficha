import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { cn } from "@/lib/utils";

interface ModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
  className?: string;
  /**
   * Chamado quando o modal termina de sair (depois da animação de fechar). Use para o que não pode
   * animar junto com ele, como uma troca de tela animada.
   */
  onAfterClose?: () => void;
}

/** Container padrão de modais do HubDrive. */
export function Modal({ open, onOpenChange, children, className, onAfterClose }: ModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className={cn("gap-5 p-6 *:min-w-0 sm:max-w-[28rem]", className)}
        // O Radix devolve o foco só depois que a animação de saída termina: é o "terminou de fechar"
        onCloseAutoFocus={onAfterClose ? () => onAfterClose() : undefined}
      >
        {children}
      </DialogContent>
    </Dialog>
  );
}

const BADGE_TONES = {
  brand: "bg-[#eef2ff] text-brand-blue",
  success: "bg-[#e9f9ef] text-[#16a34a]",
  danger: "bg-[#fdecec] text-[#dc2626]",
} as const;

interface ModalHeaderProps {
  title: string;
  description?: ReactNode;
  icon?: LucideIcon;
  tone?: keyof typeof BADGE_TONES;
  align?: "center" | "left";
}

export function ModalHeader({
  title,
  description,
  icon: Icon,
  tone = "brand",
  align = "center",
}: ModalHeaderProps) {
  const centered = align === "center";

  // Alinhado à esquerda: ícone ao lado do título/descrição (economiza altura)
  if (!centered) {
    return (
      <DialogHeader className="flex-row items-center gap-3 pr-8 text-left">
        {Icon && (
          <span
            className={cn(
              "grid size-10 shrink-0 place-items-center rounded-lg animate-in zoom-in-90 duration-200",
              BADGE_TONES[tone],
            )}
          >
            <Icon className="size-5" strokeWidth={1.9} aria-hidden="true" />
          </span>
        )}
        <div className="flex min-w-0 flex-col gap-0.5">
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </div>
      </DialogHeader>
    );
  }

  return (
    <DialogHeader
      className={cn(
        "gap-1.5",
        centered ? "items-center text-center sm:items-center sm:text-center" : "text-left",
      )}
    >
      {Icon && (
        <span
          className={cn(
            "mb-2 grid size-10 place-items-center rounded-lg animate-in zoom-in-90 duration-200",
            BADGE_TONES[tone],
          )}
        >
          <Icon className="size-5" strokeWidth={1.9} aria-hidden="true" />
        </span>
      )}
      <DialogTitle>{title}</DialogTitle>
      {description && (
        <DialogDescription className={cn(centered && "max-w-[23rem]")}>
          {description}
        </DialogDescription>
      )}
    </DialogHeader>
  );
}
