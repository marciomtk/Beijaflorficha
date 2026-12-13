import type { ComponentProps, ReactNode } from "react";
import { LoaderCircle } from "lucide-react";

import { Button } from "@/components/ui/button";

interface LoadingButtonProps extends ComponentProps<typeof Button> {
  loading?: boolean;
  loadingText?: ReactNode;
  /** Ícone exibido à esquerda quando não está carregando */
  icon?: ReactNode;
}

/** Botão com estado de carregamento (spinner + texto alternativo). */
export function LoadingButton({
  loading = false,
  loadingText,
  icon,
  children,
  disabled,
  ...props
}: LoadingButtonProps) {
  return (
    <Button disabled={disabled || loading} aria-busy={loading || undefined} {...props}>
      {loading ? <LoaderCircle className="animate-spin" aria-hidden="true" /> : icon}
      <span>{loading && loadingText ? loadingText : children}</span>
    </Button>
  );
}
