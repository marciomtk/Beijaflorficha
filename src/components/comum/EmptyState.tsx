import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface EmptyStateProps {
  icon: LucideIcon;
  /** Ilustração (URL de imagem) no lugar do ícone, para estados vazios de destaque (ex.: pasta sem arquivos) */
  illustration?: string;
  /** Com ilustração: o título fica acima da imagem (a descrição continua abaixo). Padrão: título abaixo */
  titleAbove?: boolean;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
  className?: string;
}

export function EmptyState({
  icon: Icon,
  illustration,
  titleAbove = false,
  title,
  description,
  actions,
  className,
}: EmptyStateProps) {
  const above = Boolean(illustration) && titleAbove;

  const heading = (
    <h3
      className={cn(
        "font-semibold text-brand-ink",
        illustration ? "text-title-md" : "mt-3 text-ui-lg",
        illustration && !above && "mt-1",
      )}
    >
      {title}
    </h3>
  );

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-12 text-center",
        className,
        illustration && !above && "pt-6",
      )}
    >
      {above && heading}
      {illustration ? (
        // Decorativa: o título já diz o que está acontecendo
        <img
          src={illustration}
          alt=""
          aria-hidden="true"
          draggable={false}
          className={cn("w-full max-w-68 select-none sm:max-w-80", above && "mt-2")}
        />
      ) : (
        <span className="grid size-11 place-items-center rounded-xl bg-[#eef2ff] text-brand-blue">
          <Icon className="size-5" strokeWidth={1.9} aria-hidden="true" />
        </span>
      )}
      {!above && heading}
      {description && <p className="mt-1 max-w-sm text-ui text-brand-muted">{description}</p>}
      {actions && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2">{actions}</div>
      )}
    </div>
  );
}
