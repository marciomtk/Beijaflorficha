import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { NumeroInput } from "@/components/base";

function Campo({
  inicial,
  aoMudar,
}: {
  inicial: number | null;
  aoMudar: (v: number | null) => void;
}) {
  const [valor, setValor] = useState(inicial);
  return (
    <NumeroInput
      valor={valor}
      onChange={(v) => {
        setValor(v);
        aoMudar(v);
      }}
      casas={3}
      fixo
      ariaLabel="Quantidade"
    />
  );
}

describe("NumeroInput com casas fixas", () => {
  it("mostra 1 como 1,000", () => {
    render(<Campo inicial={1} aoMudar={() => {}} />);
    expect(screen.getByLabelText("Quantidade")).toHaveValue("1,000");
  });

  it("arredonda o digitado a 3 casas ao sair do campo", () => {
    const aoMudar = vi.fn();
    render(<Campo inicial={null} aoMudar={aoMudar} />);
    const campo = screen.getByLabelText("Quantidade");
    fireEvent.change(campo, { target: { value: "2,34567" } });
    expect(campo).toHaveValue("2,34567");
    fireEvent.blur(campo);
    expect(aoMudar).toHaveBeenLastCalledWith(2.346);
    expect(campo).toHaveValue("2,346");
  });

  it("não mexe no valor vindo de fora quando nada foi digitado", () => {
    const aoMudar = vi.fn();
    render(<Campo inicial={0.12345} aoMudar={aoMudar} />);
    const campo = screen.getByLabelText("Quantidade");
    expect(campo).toHaveValue("0,123");
    fireEvent.focus(campo);
    fireEvent.blur(campo);
    expect(aoMudar).not.toHaveBeenCalled();
  });

  it("campo apagado vira vazio", () => {
    const aoMudar = vi.fn();
    render(<Campo inicial={5} aoMudar={aoMudar} />);
    const campo = screen.getByLabelText("Quantidade");
    fireEvent.change(campo, { target: { value: "" } });
    fireEvent.blur(campo);
    expect(aoMudar).toHaveBeenLastCalledWith(null);
    expect(campo).toHaveValue("");
  });
});
