import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * O tailwind-merge precisa conhecer os tokens personalizados de styles.css (mesmo ajuste do
 * HubDrive). Sem isso, "text-ui" seria tratado como cor e descartaria um "text-white" ou
 * "text-brand-ink" ao lado, e "h-control" não substituiria corretamente um "h-9".
 */
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["micro", "meta", "ui", "ui-lg", "title-sm", "title-md", "title-lg"],
      spacing: [
        "control-sm",
        "control",
        "control-lg",
        "row",
        "row-header",
        "topbar",
        "sidebar",
        "sidebar-collapsed",
      ],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
