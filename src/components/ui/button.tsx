import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";

import { cn } from "@/lib/utils";

/**
 * Tamanhos seguem os tokens de densidade (globals.css):
 * sm = 32px · default = 36px · lg = 40px (modais) · xl = tela de login.
 */
const buttonVariants = cva(
  "focus-ring inline-flex shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-md text-ui font-medium transition-[background-color,border-color,color,filter,opacity] duration-150 select-none disabled:pointer-events-none disabled:opacity-60 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      variant: {
        default: "bg-primary text-primary-foreground shadow-xs hover:bg-primary/90",
        brand:
          "bg-gradient-brand text-white shadow-[0_1px_2px_rgba(16,28,69,0.16),inset_0_1px_0_rgba(255,255,255,0.14)] hover:brightness-110 active:brightness-95",
        indigo:
          "bg-[#4a3ae0] text-white shadow-[0_1px_2px_rgba(16,28,69,0.16),inset_0_1px_0_rgba(255,255,255,0.14)] hover:bg-[#4232d4] active:bg-[#3a2bc4]",
        success:
          "bg-[linear-gradient(90deg,#15803d_0%,#16a34a_55%,#22c55e_100%)] text-white shadow-[0_1px_2px_rgba(16,28,69,0.16)] disabled:opacity-100",
        outline:
          "border border-[#dde1ee] bg-white text-brand-ink shadow-[0_1px_2px_rgba(16,28,69,0.05)] hover:border-[#c8cfe4] hover:bg-[#f8f9fd] active:bg-[#f1f3fa]",
        secondary: "bg-secondary text-secondary-foreground hover:bg-[#e3e8f8]",
        ghost: "text-brand-ink hover:bg-accent",
        link: "h-auto px-0 text-brand-blue underline-offset-4 hover:underline",
        destructive: "bg-destructive text-white hover:bg-destructive/90",
      },
      size: {
        default: "h-control px-3.5",
        sm: "h-control-sm gap-1.5 px-3",
        lg: "h-control-lg px-4 font-semibold",
        xl: "h-[4.25rem] rounded-[0.625rem] px-8 text-[1.45rem] font-semibold [&_svg:not([class*='size-'])]:size-[1.85rem]",
        icon: "size-control",
        "icon-sm": "size-control-sm",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);

function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean;
  }) {
  const Comp = asChild ? Slot : "button";

  return (
    <Comp
      data-slot="button"
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  );
}

export { Button, buttonVariants };
