import { Check, Info, TriangleAlert, X, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type NotificationTone = "success" | "error" | "warning" | "info";

const TONES: Record<NotificationTone, { icon: LucideIcon; badge: string }> = {
  success: { icon: Check, badge: "bg-[#22a35a]" },
  error: { icon: X, badge: "bg-[#e5484d]" },
  warning: { icon: TriangleAlert, badge: "bg-[#f59e0b]" },
  info: { icon: Info, badge: "bg-brand-blue" },
};

export interface NotificationAction {
  label: string;
  onClick: () => void;
}

export interface NotificationProps {
  tone: NotificationTone;
  title: string;
  description?: string | undefined;
  action?: NotificationAction | undefined;
  onClose?: (() => void) | undefined;
  className?: string | undefined;
}

/**
 * Cartão de notificação (usado pelos toasts), no padrão visual do HubDrive.
 * Medidas em px de propósito: o toast tem o mesmo tamanho no login (rem de 12px)
 * e no app (rem de 16px) — inclusive quando continua visível após o redirecionamento.
 */
export function Notification({
  tone,
  title,
  description,
  action,
  onClose,
  className,
}: NotificationProps) {
  const { icon: Icon, badge } = TONES[tone];

  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={cn(
        "flex w-[min(400px,calc(100vw-32px))] items-start gap-[12px] rounded-[12px] border border-[#e3e7f3] bg-white py-[14px] pr-[12px] pl-[16px] font-sans shadow-[0_12px_32px_-12px_rgba(16,28,69,0.24)]",
        className,
      )}
    >
      <span
        className={cn(
          "mt-px grid size-[24px] shrink-0 place-items-center rounded-full text-white",
          badge,
        )}
        aria-hidden="true"
      >
        <Icon className="size-[14px]" strokeWidth={3} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-[15px] leading-[22px] font-semibold text-brand-ink">{title}</p>
        {description && (
          <p className="mt-[2px] text-[14px] leading-[20px] text-brand-muted">{description}</p>
        )}
      </div>
      {action && (
        <button
          type="button"
          onClick={action.onClick}
          className="focus-ring shrink-0 rounded-[6px] px-[8px] py-[3px] text-[14px] leading-[20px] font-semibold text-brand-blue transition-colors hover:bg-[#eef2ff]"
        >
          {action.label}
        </button>
      )}
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          className="focus-ring grid size-[28px] shrink-0 place-items-center rounded-[6px] text-[#7a83a3] transition-colors hover:bg-brand-bg hover:text-brand-ink"
          aria-label="Fechar notificação"
        >
          <X className="size-[16px]" strokeWidth={2.25} />
        </button>
      )}
    </div>
  );
}
