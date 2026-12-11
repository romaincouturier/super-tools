import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import CourseDurationField from "./CourseDurationField";

function Harness({ initial = "0" }: { initial?: string }) {
  const [value, setValue] = useState(initial);
  return <><CourseDurationField value={value} onChange={setValue} /><output>{value}</output></>;
}

afterEach(cleanup);

describe("champ « Durée annoncée (minutes) »", () => {
  it("affiche le libellé, l'aide et la valeur du cours", () => {
    render(<Harness initial="10" />);
    expect(screen.getByLabelText("Durée annoncée (minutes)")).toHaveValue(10);
    expect(screen.getByText("Durée affichée aux apprenant·es (page d'inscription, catalogue, e-mails). Laisser 0 pour ne rien afficher.")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
  it("transmet la saisie", () => {
    render(<Harness />);
    fireEvent.change(screen.getByLabelText("Durée annoncée (minutes)"), { target: { value: "45" } });
    expect(screen.getByRole("status")).toHaveTextContent("45");
  });
  it("signale une valeur hors limites ou non entière", () => {
    render(<Harness initial="1441" />);
    expect(screen.getByRole("alert")).toHaveTextContent("entre 0 et 1440");
    fireEvent.change(screen.getByLabelText("Durée annoncée (minutes)"), { target: { value: "1.5" } });
    expect(screen.getByRole("alert")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Durée annoncée (minutes)"), { target: { value: "0" } });
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
