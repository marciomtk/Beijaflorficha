import { Toaster as Sonner, type ToasterProps } from "sonner";

/** Notificações no canto inferior direito; o visual vem de components/comum/Notification. */
function Toaster(props: ToasterProps) {
  return (
    <Sonner
      position="bottom-right"
      gap={12}
      offset={{ right: 24, bottom: 24 }}
      mobileOffset={{ bottom: 16, left: 16, right: 16 }}
      visibleToasts={4}
      toastOptions={{ unstyled: true }}
      {...props}
    />
  );
}

export { Toaster };
