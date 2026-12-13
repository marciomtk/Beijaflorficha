import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Campo de texto com foco nítido: a borda engrossa e fica azul (sem halo).
 * O "engrossar" usa sombra interna de 1px para não deslocar o layout.
 */
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-control w-full min-w-0 rounded-md border border-[#d3d9ea] bg-white px-3 py-1 text-ui text-brand-ink shadow-[0_1px_2px_0_rgba(16,28,69,0.05)] transition-[border-color,box-shadow] duration-150 outline-none placeholder:text-[#6b7594] selection:bg-brand-blue selection:text-white disabled:pointer-events-none disabled:cursor-not-allowed disabled:bg-[#f7f8fc] disabled:opacity-70",
        "hover:border-[#bcc4dc] focus:border-brand-blue focus:shadow-[inset_0_0_0_1px_var(--color-brand-blue)]",
        "aria-invalid:border-destructive aria-invalid:hover:border-destructive aria-invalid:focus:shadow-[inset_0_0_0_1px_var(--color-destructive)]",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
