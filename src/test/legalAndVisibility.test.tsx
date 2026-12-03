import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { I18nProvider } from "@/lib/i18n";
import LegalPage from "@/pages/LegalPage";
import ServicePage from "@/pages/ServicePage";
import { Route, Routes } from "react-router-dom";
import { LEGAL } from "@/content/legal";
import { SHOW_CALCULATOR } from "@/lib/features";

const wrap = (ui: React.ReactNode, path = "/") =>
  render(<MemoryRouter initialEntries={[path]}><I18nProvider>{ui}</I18nProvider></MemoryRouter>);

describe("legal pages", () => {
  it("privacy policy names the controller, the client panel and wFirma", () => {
    wrap(<LegalPage kind="privacy" />);
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("Polityka prywatności");
    const text = document.body.textContent ?? "";
    expect(text).toContain("KRS 0001224296");
    expect(text).toContain("Efektywne Biuro Rachunkowe");
    expect(text).toContain("wFirma");
    expect(text).toContain("Prezesa Urzędu Ochrony Danych Osobowych");
  });

  it("terms state the calculator is only a preliminary estimate, not tax advice", () => {
    wrap(<LegalPage kind="terms" />);
    const text = document.body.textContent ?? "";
    expect(text).toContain("wyłącznie wstępną, orientacyjną oceną");
    expect(text).toContain("nie stanowią doradztwa podatkowego");
  });

  it("every language has both documents with the same number of sections", () => {
    for (const kind of ["privacy", "terms"] as const) {
      const n = LEGAL.pl[kind].sections.length;
      expect(LEGAL.ru[kind].sections.length).toBe(n);
      expect(LEGAL.en[kind].sections.length).toBe(n);
    }
  });
});

describe("calculator is hidden from the public site", () => {
  it("is switched off", () => {
    expect(SHOW_CALCULATOR).toBe(false);
  });

  it("service pages show no calculator", () => {
    wrap(<Routes><Route path="/uslugi/:slug" element={<ServicePage />} /></Routes>, "/uslugi/jdg");
    expect(screen.queryByText(/Kalkulator podatkowy/)).toBeNull();
    expect(screen.queryByText(/Wstępna kalkulacja/)).toBeNull();
  });
});

describe("no consultation service", () => {
  it("consultations page no longer exists", () => {
    wrap(<Routes><Route path="/uslugi/:slug" element={<ServicePage />} /></Routes>, "/uslugi/konsultacje");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("404");
  });
});

describe("no legal or registration services", () => {
  it("registration page no longer exists", () => {
    wrap(<Routes><Route path="/uslugi/:slug" element={<ServicePage />} /></Routes>, "/uslugi/rejestracja");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent("404");
  });
});
