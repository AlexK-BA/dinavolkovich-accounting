import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import TaxCalculatorV2 from "@/components/TaxCalculatorV2";
import VatEstimate from "@/components/VatEstimate";
import CompanyEstimate from "@/components/CompanyEstimate";
import { useI18n } from "@/lib/i18n";
import { SHOW_CALCULATOR } from "@/lib/features";
import { usePageMeta } from "@/lib/usePageMeta";
import { useNoIndex } from "@/lib/useNoIndex";

type BusinessType = "jdg" | "jdg-vat" | "sp-z-oo";
const types: BusinessType[] = ["jdg", "jdg-vat", "sp-z-oo"];

export default function CalculatorPage() {
  const { lang } = useI18n();
  usePageMeta();
  useNoIndex(!SHOW_CALCULATOR);
  const [params, setParams] = useSearchParams();
  const initial = params.get("type");
  const [type, setType] = useState<BusinessType>(types.includes(initial as BusinessType) ? initial as BusinessType : "jdg");
  useEffect(() => {
    const next = params.get("type");
    if (types.includes(next as BusinessType)) setType(next as BusinessType);
  }, [params]);
  const labels = {
    pl: { title: "Kalkulator dla firm", intro: "Wybierz formę działalności. Wyniki są orientacyjne i wymagają potwierdzenia przez księgową.", back: "Strona główna", company: "Sp. z o.o. — symulacja CIT i dywidendy", companyText: "Podatek CIT, wynagrodzenia, wypłaty zysku i składki zależą od sytuacji spółki. Nie stosujemy tutaj kalkulatora PIT dla JDG.", quote: "Zapytaj o kalkulację spółki", vat: "Dla JDG + VAT porównujemy PIT i osobno szacujemy VAT należny oraz naliczony." },
    ru: { title: "Калькулятор для бизнеса", intro: "Выберите форму бизнеса. Расчёты ориентировочные и требуют подтверждения бухгалтером.", back: "Главная", company: "Sp. z o.o. — расчёт CIT и дивидендов", companyText: "CIT, зарплаты, распределение прибыли и взносы зависят от обстоятельств компании. Формулы PIT для JDG здесь не применяются.", quote: "Запросить расчёт для компании", vat: "Для JDG + VAT отдельно рассчитываются PIT и ориентировочный VAT." },
    en: { title: "Business tax calculator", intro: "Select your business structure. Estimates require accountant confirmation.", back: "Home", company: "Sp. z o.o. — CIT and dividend estimate", companyText: "CIT, payroll, profit distributions and contributions depend on company circumstances. JDG PIT calculations do not apply.", quote: "Request a company estimate", vat: "For JDG + VAT, PIT and estimated input/output VAT are calculated separately." },
  }[lang];
  const choose = (next: BusinessType) => { setType(next); setParams({ type: next }); };
  return <div className="min-h-screen bg-background text-foreground">
    <Header />
    <main className="pt-28">
      <div className="max-w-6xl mx-auto px-5 md:px-10">
        <Link className="text-sm text-primary underline" to="/">{labels.back}</Link>
        <h1 className="text-3xl md:text-4xl font-bold mt-5 mb-3">{labels.title}</h1>
        <p className="text-muted-foreground mb-8">{labels.intro}</p>
        <div role="group" aria-label={labels.title} className="grid sm:grid-cols-3 gap-3 mb-8">
          {types.map(item => <button key={item} type="button" aria-pressed={type === item} onClick={() => choose(item)} className={`rounded-xl border px-5 py-5 text-left font-semibold transition-colors ${type === item ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card hover:border-primary"}`}>
            {item === "jdg" ? "JDG" : item === "jdg-vat" ? "JDG + VAT" : "Sp. z o.o."}
          </button>)}
        </div>
        {type === "sp-z-oo" ? <CompanyEstimate /> : <>
          <TaxCalculatorV2 key={type} initialRevenue={type === "jdg-vat" ? 20000 : 12000} initialRate={0.12} hideBusinessType />
          {type === "jdg-vat" && <VatEstimate />}
        </>}
      </div>
    </main>
    <Footer />
  </div>;
}
