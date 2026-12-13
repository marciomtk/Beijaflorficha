import { useState, type KeyboardEvent } from "react";
import { ArrowBigUpDash, Eye, EyeOff, LockKeyhole } from "lucide-react";

import { cn } from "@/lib/utils";

import { TextField, type TextFieldProps } from "./TextField";

type PasswordFieldProps = Omit<TextFieldProps, "type" | "endAdornment">;

/** Campo de senha com botão mostrar/ocultar e aviso de Caps Lock. */
export function PasswordField({
  icon = LockKeyhole,
  fieldSize = "md",
  onKeyUp,
  onBlur,
  hint,
  ...props
}: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const [capsLock, setCapsLock] = useState(false);

  function handleKeyUp(event: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(event.getModifierState?.("CapsLock") ?? false);
    onKeyUp?.(event);
  }

  return (
    <TextField
      {...props}
      icon={icon}
      fieldSize={fieldSize}
      type={visible ? "text" : "password"}
      onKeyUp={handleKeyUp}
      onBlur={(event) => {
        setCapsLock(false);
        onBlur?.(event);
      }}
      hint={
        capsLock ? (
          <span className="inline-flex items-center gap-1.5 font-medium text-[#b45309]">
            <ArrowBigUpDash className="size-[1.1em]" aria-hidden="true" />
            Caps Lock está ativado
          </span>
        ) : (
          hint
        )
      }
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((value) => !value)}
          aria-label={visible ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={visible}
          title={visible ? "Ocultar senha" : "Mostrar senha"}
          className={cn(
            "grid place-items-center rounded-lg text-[#56617f] transition-colors duration-200 hover:bg-brand-bg hover:text-brand-blue focus-ring",
            fieldSize === "lg" ? "size-[2.6rem]" : "size-8",
          )}
        >
          {visible ? (
            <Eye className={fieldSize === "lg" ? "size-[1.45rem]" : "size-4"} strokeWidth={1.8} />
          ) : (
            <EyeOff
              className={fieldSize === "lg" ? "size-[1.45rem]" : "size-4"}
              strokeWidth={1.8}
            />
          )}
        </button>
      }
    />
  );
}
