import { describe, expect, it } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@/lib/i18n";
import TaxCalculatorV2 from "@/components/TaxCalculatorV2";

const renderCalc = () =>
  render(
    <MemoryRouter>
      <I18nProvider>
        <TaxCalculatorV2 hideBusinessType />
      </I18nProvider>
    </MemoryRouter>,
  );

describe("TaxCalculatorV2 UI", () => {
  it("shows the 2027 heading, preliminary note and best-option summary", () => {
    renderCalc();
    expect(screen.getByRole("heading", { level: 2, name: /JDG 2027/ })).toBeInTheDocument();
    expect(screen.getByText(/nie została jeszcze oficjalnie ogłoszona/)).toBeInTheDocument();
    expect(screen.getByText(/najwięcej zostaje na rękę/)).toBeInTheDocument();
  });

  it("formats the ryczałt rate without floating-point noise in the PDF block", () => {
    const { container } = renderCalc();
    fireEvent.change(screen.getByLabelText(/Stawka ryczałtu/), { target: { value: "0.14" } });
    expect(container.querySelector("#tax-print-report")?.textContent).toContain("14%");
    expect(container.textContent).not.toContain("14.000000000000002");
  });

  it("lets the revenue field be cleared and shows the loss warning", () => {
    renderCalc();
    const revenue = screen.getByLabelText(/Przychód miesięczny/) as HTMLInputElement;
    fireEvent.change(revenue, { target: { value: "" } });
    expect(revenue.value).toBe("");
    expect(screen.getByRole("alert")).toHaveTextContent(/nie pokrywa kosztów/);
  });
});
