import { toast } from "sonner";

import { Notification, type NotificationAction, type NotificationTone } from "./Notification";

interface NotifyOptions {
  duration?: number;
  /** Botão de ação na notificação (ex.: "Desfazer") */
  action?: NotificationAction;
}

function show(
  tone: NotificationTone,
  title: string,
  description?: string,
  options?: NotifyOptions,
) {
  return toast.custom(
    (id) => (
      <Notification
        tone={tone}
        title={title}
        description={description}
        action={
          options?.action && {
            label: options.action.label,
            onClick: () => {
              options.action?.onClick();
              toast.dismiss(id);
            },
          }
        }
        onClose={() => toast.dismiss(id)}
      />
    ),
    { duration: options?.duration ?? (tone === "error" ? 6000 : options?.action ? 7000 : 4500) },
  );
}

/**
 * API única de notificações do app.
 * Ex.: notify.success("Arquivo enviado", "Contrato.pdf foi salvo em Financeiro.")
 */
export const notify = {
  success: (title: string, description?: string, options?: NotifyOptions) =>
    show("success", title, description, options),
  error: (title: string, description?: string, options?: NotifyOptions) =>
    show("error", title, description, options),
  warning: (title: string, description?: string, options?: NotifyOptions) =>
    show("warning", title, description, options),
  info: (title: string, description?: string, options?: NotifyOptions) =>
    show("info", title, description, options),
  dismiss: (id?: string | number) => toast.dismiss(id),
};
