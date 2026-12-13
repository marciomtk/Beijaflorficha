import { useId, type ComponentProps, type ReactNode } from "react";
import { CircleAlert, type LucideIcon } from "lucide-react";

import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";

type FieldSize = "md" | "lg";

interface SizeStyle {
  input: string;
  icon: string;
  iconLeft: string;
  withIcon: string;
  withoutIcon: string;
  withEnd: string;
  endOffset: string;
  label: string;
  message: string;
}

const SIZE_STYLES: Record<FieldSize, SizeStyle> = {
  // "md": padrão do sistema (modais e formulários) — 40px, texto 13px
  md: {
    input: "h-control-lg text-ui",
    icon: "size-4",
    iconLeft: "left-3",
    withIcon: "pl-9",
    withoutIcon: "pl-3",
    withEnd: "pr-10",
    endOffset: "right-1",
    label: "mb-1.5 text-meta font-semibold text-brand-ink",
    message: "mt-1.5 text-meta",
  },
  // "lg": telas de autenticação (escala fixa do AuthLayout)
  lg: {
    input: "h-[3.6rem] rounded-[0.625rem] text-[1.2rem]",
    icon: "size-[1.5rem]",
    iconLeft: "left-[1.2rem]",
    withIcon: "pl-[4.1rem]",
    withoutIcon: "pl-[1.25rem]",
    withEnd: "pr-[4.5rem]",
    endOffset: "right-[0.7rem]",
    label: "mb-[0.45rem] text-[1.05rem] font-medium text-brand-ink",
    message: "mt-2 text-[0.9rem]",
  },
};

export interface TextFieldProps extends Omit<ComponentProps<"input">, "size"> {
  label: string;
  /** Mantém o rótulo apenas para leitores de tela */
  hideLabel?: boolean;
  icon?: LucideIcon;
  error?: string | null;
  /** Força o estado de erro sem mensagem (ex.: credenciais inválidas) */
  invalid?: boolean;
  hint?: ReactNode;
  endAdornment?: ReactNode;
  fieldSize?: FieldSize;
  containerClassName?: string;
}

export function TextField({
  id,
  label,
  hideLabel = false,
  icon: Icon,
  error,
  invalid,
  hint,
  endAdornment,
  fieldSize = "md",
  className,
  containerClassName,
  ...props
}: TextFieldProps) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const messageId = `${inputId}-message`;
  const hasError = Boolean(error) || Boolean(invalid);
  const styles = SIZE_STYLES[fieldSize];

  return (
    <div className={cn("w-full text-left", containerClassName)}>
      <Label htmlFor={inputId} className={cn(hideLabel ? "sr-only" : styles.label)}>
        {label}
      </Label>

      <div className="group relative">
        {Icon && (
          <Icon
            aria-hidden="true"
            strokeWidth={1.8}
            className={cn(
              "pointer-events-none absolute top-1/2 -translate-y-1/2 text-brand-muted transition-colors duration-150 group-focus-within:text-brand-blue",
              styles.icon,
              styles.iconLeft,
              hasError && "text-destructive group-focus-within:text-destructive",
            )}
          />
        )}

        <Input
          id={inputId}
          aria-invalid={hasError || undefined}
          aria-describedby={error || hint ? messageId : undefined}
          className={cn(
            styles.input,
            Icon ? styles.withIcon : styles.withoutIcon,
            endAdornment ? styles.withEnd : "pr-3",
            className,
          )}
          {...props}
        />

        {endAdornment && (
          <div
            className={cn("absolute top-1/2 flex -translate-y-1/2 items-center", styles.endOffset)}
          >
            {endAdornment}
          </div>
        )}
      </div>

      {error ? (
        <p
          id={messageId}
          role="alert"
          className={cn(
            "flex items-center gap-1.5 font-medium text-destructive animate-in fade-in slide-in-from-top-1 duration-200",
            styles.message,
          )}
        >
          <CircleAlert className="size-[1.05em] shrink-0" strokeWidth={2.25} aria-hidden="true" />
          {error}
        </p>
      ) : (
        hint && (
          <div id={messageId} className={cn("text-brand-muted", styles.message)}>
            {hint}
          </div>
        )
      )}
    </div>
  );
}
