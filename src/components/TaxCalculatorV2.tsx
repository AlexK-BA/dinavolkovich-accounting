import contacts from "@/content/contacts.json";
import {useEffect,useMemo,useState} from "react";
import {calculateTax, activeMonthsOf, type TaxResult, type ZusMode} from "@/lib/taxCalculatorV2";
import {CURRENT_TAX_PARAMS} from "@/lib/taxParams";
import {useI18n} from "@/lib/i18n";
const P=CURRENT_TAX_PARAMS;
const Y=P.year;
const money=(n:number)=>n.toLocaleString("pl-PL",{maximumFractionDigits:2,minimumFractionDigits:2})+" zł";
const percent=(r:number)=>(r*100).toLocaleString("pl-PL",{maximumFractionDigits:2})+"%";
const rates=[0.02,0.03,0.055,0.085,0.10,0.12,0.125,0.14,0.15,0.17];
const descriptions={skala:"Skala podatkowa",liniowy:"Podatek liniowy",ryczalt:"Ryczałt"};
const uiText={
 pl:{heading:`Kalkulator podatkowy JDG ${Y}`,intro:"Porównanie orientacyjne: skala podatkowa, podatek liniowy i ryczałt.",warning:"Ważne — tylko szacunkowe wyliczenia",warningBody:"Wyniki są przybliżonymi szacunkami opartymi na uproszczonych założeniach. Nie są poradą podatkową ani gwarancją oszczędności. Wybór formy opodatkowania należy zweryfikować z księgową.",contact:"Zapytaj FINBIZ CENTRUM",simple:"Uproszczony",detailed:"Szczegółowy",revenue:"Przychód miesięczny netto (zł)",costs:"Koszty miesięczne (zł)",rate:"Stawka ryczałtu — wymaga potwierdzenia PKWiU",zus:"Składki społeczne ZUS",sickness:"Dobrowolne chorobowe",start:"Miesiąc rozpoczęcia (1–12)",months:"Liczba miesięcy działalności",deduction:"Inne odliczenia roczne (zł) — tylko kwalifikowane",net:"Szacunkowo na rękę / rok",annualRevenue:"Przychód",annualCosts:"Koszty",social:"ZUS społeczny i FP/FS",health:"Składka zdrowotna",pit:"Podatek PIT",monthly:"Średnio na miesiąc",disclaimer:`Model szacunkowy ${Y}. Nie uwzględnia wszystkich ulg, wyjątków, zmian podstaw składek ani indywidualnych okoliczności. Wymaga weryfikacji przez księgową.`,terms:"Regulamin kalkulatora",regimes:["Skala podatkowa","Podatek liniowy","Ryczałt"],preliminary:"Część parametrów na rok "+Y+" nie została jeszcze oficjalnie ogłoszona — wyniki dla ryczałtu i podatku liniowego są wstępne.",loss:"Przy tych danych działalność nie pokrywa kosztów i składek. Składki ZUS i minimalna składka zdrowotna są należne także przy stracie; ryczałt liczony jest od przychodu, nie od dochodu.",best:"W tym scenariuszu najwięcej zostaje na rękę przy formie",diff:"różnica względem kolejnej formy",verified:"Parametry sprawdzone",sources:"Źródła parametrów"},
 ru:{heading:`Налоговый калькулятор JDG ${Y}`,intro:"Предварительное сравнение: налоговая шкала, линейный налог и ryczałt.",warning:"Важно — только предварительный расчёт",warningBody:"Результаты приблизительны и основаны на упрощённых допущениях. Они не являются налоговой консультацией или гарантией экономии. Выбор режима налогообложения необходимо согласовать с бухгалтером.",contact:"Связаться с FINBIZ CENTRUM",simple:"Простой",detailed:"Подробный",revenue:"Выручка в месяц без VAT (zł)",costs:"Расходы в месяц (zł)",rate:"Ставка ryczałt — необходимо подтвердить PKWiU",zus:"Социальные взносы ZUS",sickness:"Добровольное chorobowe",start:"Месяц начала (1–12)",months:"Количество месяцев деятельности",deduction:"Другие годовые вычеты (zł) — только допустимые",net:"Ориентировочно на руки / год",annualRevenue:"Выручка",annualCosts:"Расходы",social:"Социальные взносы и FP/FS",health:"Медицинские взносы",pit:"Налог PIT",monthly:"В среднем за месяц",disclaimer:`Ориентировочная модель ${Y} года. Не учитывает все льготы, исключения, изменения баз взносов и индивидуальные обстоятельства. Требует проверки бухгалтером.`,terms:"Правила калькулятора",regimes:["Налоговая шкала","Линейный налог","Ryczałt"],preliminary:"Часть параметров на "+Y+" год ещё официально не опубликована — результаты для ryczałt и линейного налога предварительные.",loss:"При таких данных деятельность не покрывает расходы и взносы. ZUS и минимальный медицинский взнос платятся и при убытке; ryczałt считается от выручки, а не от прибыли.",best:"В этом сценарии больше всего остаётся на руки при режиме",diff:"разница со следующим режимом",verified:"Параметры проверены",sources:"Источники параметров"},
 en:{heading:`JDG tax calculator ${Y}`,intro:"Indicative comparison: tax scale, flat tax and ryczałt.",warning:"Important — estimates only",warningBody:"Results are approximate and based on simplified assumptions. They are not tax advice or a guarantee of savings. Confirm your tax regime with an accountant.",contact:"Ask FINBIZ CENTRUM",simple:"Simple",detailed:"Detailed",revenue:"Monthly revenue excluding VAT (PLN)",costs:"Monthly expenses (PLN)",rate:"Ryczałt rate — PKWiU confirmation required",zus:"ZUS social contributions",sickness:"Voluntary sickness insurance",start:"Starting month (1–12)",months:"Number of active months",deduction:"Other annual deductions (PLN) — eligible only",net:"Estimated take-home / year",annualRevenue:"Revenue",annualCosts:"Expenses",social:"Social contributions and FP/FS",health:"Health contributions",pit:"PIT tax",monthly:"Monthly average",disclaimer:`Indicative ${Y} model. Does not include all reliefs, exceptions, changes to contribution bases or individual circumstances. Accountant verification required.`,terms:"Calculator terms",regimes:["Tax scale","Flat tax","Ryczałt"],preliminary:"Some "+Y+" parameters are not yet officially announced — ryczałt and flat-tax results are preliminary.",loss:"With these inputs the business does not cover its costs and contributions. ZUS and the minimum health contribution are due even at a loss; ryczałt is charged on revenue, not profit.",best:"In this scenario the highest take-home is under",diff:"difference vs. the next option",verified:"Parameters checked",sources:"Parameter sources"}
} as const;
const pdfText = {
 pl: {button:"Zapisz jako PDF",title:`Porównanie form opodatkowania JDG — ${Y}`,subtitle:"Orientacyjna symulacja podatkowa",generated:"Data wygenerowania",period:"Okres",months:"miesięcy",revenue:"Przychód miesięczny",costs:"Koszty miesięczne",rate:"Stawka ryczałtu",zus:"Rodzaj ZUS",sickness:"Dobrowolne chorobowe",yes:"Tak",no:"Nie",annualRevenue:"Przychód roczny",annualCosts:"Koszty roczne",social:"Składki społeczne",health:"Składka zdrowotna",pit:"Podatek PIT",net:"Kwota po kosztach i podatkach",monthly:"Średnio miesięcznie",disclaimer:"UWAGA: Wyniki są szacunkowe, bazują na uproszczonych założeniach i nie stanowią porady podatkowej. Nie obejmują wszystkich ulg, wyjątków i zasad rozliczania składek. Ostateczne wyliczenie i wybór formy opodatkowania należy potwierdzić z księgową FINBIZ CENTRUM.",contact:"Strona: finbizcentrum.pl",regimes:["Skala podatkowa","Podatek liniowy","Ryczałt"]},
 ru: {button:"Сохранить как PDF",title:`Сравнение режимов налогообложения JDG — ${Y}`,subtitle:"Предварительный налоговый расчёт",generated:"Дата формирования",period:"Период",months:"мес.",revenue:"Месячная выручка",costs:"Месячные расходы",rate:"Ставка ryczałt",zus:"Режим ZUS",sickness:"Добровольное chorobowe",yes:"Да",no:"Нет",annualRevenue:"Годовая выручка",annualCosts:"Годовые расходы",social:"Социальные взносы",health:"Медицинские взносы",pit:"Налог PIT",net:"Остаток после расходов и налогов",monthly:"В среднем за месяц",disclaimer:"ВНИМАНИЕ: Расчёты приблизительные и основаны на упрощённых допущениях. Это не налоговая консультация. Учтены не все льготы, исключения и правила взносов. Итоговые расчёты и выбор режима необходимо подтвердить у бухгалтера FINBIZ CENTRUM.",contact:"Сайт: finbizcentrum.pl",regimes:["Налоговая шкала","Линейный налог","Ryczałt"]},
 en: {button:"Save as PDF",title:`JDG tax regime comparison — ${Y}`,subtitle:"Indicative tax estimate",generated:"Generated on",period:"Period",months:"months",revenue:"Monthly revenue",costs:"Monthly costs",rate:"Ryczałt rate",zus:"ZUS category",sickness:"Voluntary sickness insurance",yes:"Yes",no:"No",annualRevenue:"Annual revenue",annualCosts:"Annual costs",social:"Social contributions",health:"Health contributions",pit:"PIT income tax",net:"Net after expenses and taxes",monthly:"Monthly average",disclaimer:"IMPORTANT: These figures are estimates based on simplified assumptions, not tax advice. Not all reliefs, exceptions or contribution rules are included. Confirm final figures and tax regime eligibility with a FINBIZ CENTRUM accountant.",contact:"Website: finbizcentrum.pl",regimes:["Tax scale","Flat tax","Ryczałt"]},
} as const;
const zusLabels = {pl:{start:"Ulga na start",preferential:"Preferencyjny ZUS",full:"Pełny ZUS"},ru:{start:"Ulga na start",preferential:"Льготный ZUS",full:"Полный ZUS"},en:{start:"Start-up relief",preferential:"Preferential ZUS",full:"Full ZUS"}} as const;
const regimeOrder = ["skala","liniowy","ryczalt"] as const;

function NumberField({label,value,onChange,max}:{label:string;value:number;onChange:(n:number)=>void;max?:number}){
 const [text,setText]=useState(String(value));
 useEffect(()=>{setText(prev=>Number(prev.replace(/\s/g,"").replace(",","."))===value?prev:String(value));},[value]);
 return <label className="block text-sm font-semibold">{label}<input className="mt-2 w-full rounded-md border border-border bg-background p-3" type="text" inputMode="decimal" value={text}
  onChange={e=>{const raw=e.target.value;setText(raw);const n=Number(raw.replace(/\s/g,"").replace(",","."));if(raw.trim()===""){onChange(0);}else if(Number.isFinite(n)){onChange(Math.max(0,max!==undefined?Math.min(max,n):n));}}}
  onBlur={()=>setText(String(value))}/></label>;
}

export default function TaxCalculator({initialRevenue=12000,initialRate=0.12,hideBusinessType=false}:{initialRevenue?:number;initialRate?:number;hideBusinessType?:boolean}={}){
 const {lang}=useI18n();
 const [detailed,setDetailed]=useState(false);
 const [businessType,setBusinessType]=useState<"jdg"|"sp-z-oo">("jdg");
 const [revenue,setRevenue]=useState(initialRevenue);
 const [costs,setCosts]=useState(2000);
 const [rate,setRate]=useState(initialRate);
 const [zusMode,setZusMode]=useState<ZusMode>("full");
 const [chorobowe,setChorobowe]=useState(true);
 const [months,setMonths]=useState(12);
 const [startMonth,setStartMonth]=useState(1);
 const [deduction,setDeduction]=useState(0);
 const result=useMemo(()=>calculateTax({monthlyRevenue:revenue,monthlyCosts:costs,ryczaltRate:rate,zusMode,chorobowe,months,startMonth,additionalDeduction:deduction}),[revenue,costs,rate,zusMode,chorobowe,months,startMonth,deduction]);
 const ranked=[...result].sort((a,b)=>b.net-a.net);
 const best=ranked[0];
 const bestDiff=ranked.length>1?ranked[0].net-ranked[1].net:0;
 const isLoss=result.some(r=>r.net<0)||revenue<=costs;
 const preliminary=P.health.ryczalt.preliminary||P.health.liniowyDeductionLimitPreliminary;
 const pdf=pdfText[lang];
 const ui=uiText[lang];
 const printPdf=()=>{window.print();}; // Chromium: choose “Save as PDF” in the print dialog.
 const numberField=(label:string,value:number,change:(n:number)=>void,max?:number)=><NumberField label={label} value={value} onChange={change} max={max}/>;
 return <section id="calculator" className="section-padding bg-card"><div className="max-w-6xl mx-auto">
  <h2 className="text-3xl md:text-4xl font-bold mb-3">{ui.heading}</h2>
  {!hideBusinessType && <label className="block text-sm font-semibold mb-5">{lang==="pl"?"Forma działalności":lang==="ru"?"Тип бизнеса":"Business type"}
    <select className="mt-2 block w-full max-w-sm rounded-md border border-border bg-background p-3" value={businessType} onChange={e=>setBusinessType(e.target.value as "jdg"|"sp-z-oo")}>
      <option value="jdg">JDG — jednoosobowa działalność gospodarcza</option>
      <option value="sp-z-oo">Sp. z o.o. — spółka z ograniczoną odpowiedzialnością</option>
    </select>
  </label>}
  {businessType==="sp-z-oo" ? <div className="rounded-xl border border-border bg-background p-7">
    <h3 className="text-xl font-semibold mb-3">{lang==="pl"?"Kalkulacja dla sp. z o.o.":lang==="ru"?"Расчёт для sp. z o.o.":"Sp. z o.o. estimate"}</h3>
    <p className="text-muted-foreground mb-5">{lang==="pl"?"Spółka z o.o. rozlicza CIT, a wynagrodzenie i dystrybucja zysku wymagają osobnej analizy. Kalkulator PIT dla JDG nie jest tu właściwy.":lang==="ru"?"Для sp. z o.o. применяются CIT и отдельные правила выплаты прибыли и вознаграждений. Калькулятор PIT для JDG здесь неприменим.":"A limited company uses CIT and separate rules for profit distributions and remuneration. The JDG PIT calculator is not applicable."}</p>
    <a className="inline-block rounded-md bg-primary text-primary-foreground px-5 py-3 font-semibold" href="/uslugi/sp-z-oo">{lang==="pl"?"Zobacz usługę i zapytaj o wycenę":lang==="ru"?"Посмотреть услугу и запросить расчёт":"View service and request a quote"}</a>
  </div> : <>
  <p className="text-muted-foreground mb-5">{ui.intro}</p>
  <div role="note" className="border-2 border-primary/40 rounded-xl p-5 mb-7 bg-background">
   <strong className="block mb-2">{ui.warning}</strong>
   <p className="text-sm leading-relaxed">{ui.warningBody} <a href="/#contact" className="underline text-primary">{ui.contact}</a>.</p>
  </div>
  <div className="flex gap-2 mb-6" role="group" aria-label={ui.heading}>
   <button type="button" aria-pressed={!detailed} onClick={()=>setDetailed(false)} className={`rounded-md px-5 py-2 border ${!detailed?"bg-primary text-primary-foreground":"bg-background"}`}>{ui.simple}</button>
   <button type="button" aria-pressed={detailed} onClick={()=>setDetailed(true)} className={`rounded-md px-5 py-2 border ${detailed?"bg-primary text-primary-foreground":"bg-background"}`}>{ui.detailed}</button>
  </div>
  <div className="rounded-xl bg-background border border-border p-5 md:p-7 mb-8 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
   {numberField(ui.revenue,revenue,setRevenue)}
   {numberField(ui.costs,costs,setCosts)}
   <label className="block text-sm font-semibold">{ui.rate}<select className="mt-2 w-full rounded-md border border-border bg-background p-3" value={rate} onChange={e=>setRate(Number(e.target.value))}>{rates.map(r=><option key={r} value={r}>{percent(r)}</option>)}</select></label>
   <label className="block text-sm font-semibold">{ui.zus}<select className="mt-2 w-full rounded-md border border-border bg-background p-3" value={zusMode} onChange={e=>setZusMode(e.target.value as ZusMode)}><option value="full">{zusLabels[lang].full}</option><option value="preferential">{zusLabels[lang].preferential}</option><option value="start">{zusLabels[lang].start}</option></select></label>
   {detailed&&<><label className="flex items-center gap-3 text-sm"><input type="checkbox" checked={chorobowe} onChange={e=>setChorobowe(e.target.checked)}/>{ui.sickness}</label>{numberField(ui.start,startMonth,n=>setStartMonth(Math.min(12,Math.max(1,n))),12)}{numberField(ui.months,months,n=>setMonths(Math.min(12,Math.max(1,n))),12)}{numberField(ui.deduction,deduction,setDeduction)}</>}
  </div>
  {zusMode==="start"&&activeMonthsOf({months,startMonth})>6&&<p role="alert" className="mb-5 text-sm font-semibold text-destructive">{lang==="pl"?"Ulga na start: po sześciu miesiącach model przechodzi na preferencyjny ZUS. Daty i uprawnienia wymagają potwierdzenia.":lang==="ru"?"Ulga na start: после шести месяцев модель переходит на льготный ZUS. Фактические даты и право на льготу нужно проверить.":"Start-up relief: after six months the model switches to preferential ZUS. Actual eligibility and dates require verification."}</p>}
  <div className="mb-5"><button type="button" onClick={printPdf} className="rounded-md bg-primary text-primary-foreground px-5 py-3 font-semibold hover:opacity-90" aria-label={pdf.button}>{pdf.button}</button></div>
  {preliminary&&<p role="note" className="mb-4 text-sm text-muted-foreground border-l-4 border-primary/40 pl-3">{ui.preliminary}</p>}
  {isLoss?<p role="alert" className="mb-5 text-sm font-semibold text-destructive">{ui.loss}</p>:
   <p className="mb-5 rounded-lg bg-primary/10 px-4 py-3 text-sm"><strong>{ui.best}: {ui.regimes[regimeOrder.indexOf(best.regime)]}</strong>{bestDiff>0&&<> — {ui.diff}: {money(bestDiff)} / {lang==="ru"?"год":lang==="en"?"year":"rok"}</>}</p>}
  <div className="grid md:grid-cols-3 gap-5">{result.map(r=><article key={r.regime} className={`rounded-xl border bg-background p-5 ${!isLoss&&r.regime===best.regime?"border-primary border-2":"border-border"}`}>
   <h3 className="text-xl font-semibold mb-3">{ui.regimes[regimeOrder.indexOf(r.regime)]}</h3>
   <p className="text-xs text-muted-foreground mb-2">{ui.net}</p><p className="text-2xl font-bold text-primary mb-5">{money(r.net)}</p>
   <dl className="text-sm space-y-3">{[[ui.annualRevenue,r.annualRevenue],[ui.annualCosts,r.annualCosts],[ui.social,r.social],[ui.health,r.health],[ui.pit,r.pit],[ui.monthly,r.monthlyNet]].map(([k,v])=><div key={String(k)} className="flex justify-between gap-2"><dt className="text-muted-foreground">{k}</dt><dd className="font-medium text-right">{money(Number(v))}</dd></div>)}</dl>
  </article>)}</div>
  <details className="mt-6 text-xs text-muted-foreground"><summary className="cursor-pointer">{ui.sources} · {ui.verified}: {P.verifiedAt}</summary><ul className="mt-2 list-disc pl-5 space-y-1">{P.sources.map(src=><li key={src.url}><a className="underline" href={src.url} target="_blank" rel="noopener noreferrer">{src.label}</a></li>)}</ul>{preliminary&&<ul className="mt-2 list-disc pl-5 space-y-1">{P.pendingNotes.map(n=><li key={n}>{n}</li>)}</ul>}</details>
  <p className="text-xs text-muted-foreground mt-4">{ui.disclaimer} <a href="/regulamin" className="underline">{ui.terms}</a> · <a href={`mailto:${contacts.email}`} className="underline">{ui.contact}</a>.</p>
 </>}
 {businessType==="jdg" && <div id="tax-print-report" className="tax-print-report">
  <header className="tax-print-header"><img src="/finbiz-logo.svg" alt="FINBIZ CENTRUM"/><div><h1>{pdf.title}</h1><p>{pdf.subtitle}</p></div></header>
  <p className="tax-print-date">{pdf.generated}: {new Intl.DateTimeFormat(lang==="pl"?"pl-PL":lang==="ru"?"ru-RU":"en-GB",{dateStyle:"long"}).format(new Date())}</p>
  <div className="tax-print-inputs">
   <p><strong>{pdf.period}:</strong> {startMonth}–{Math.min(12,startMonth+months-1)} / {Y} ({activeMonthsOf({months,startMonth})} {pdf.months})</p>
   <p><strong>{pdf.revenue}:</strong> {money(revenue)}</p>
   <p><strong>{pdf.costs}:</strong> {money(costs)}</p>
   <p><strong>{pdf.rate}:</strong> {percent(rate)}</p>
   <p><strong>{pdf.zus}:</strong> {zusLabels[lang][zusMode]}</p>
   <p><strong>{pdf.sickness}:</strong> {chorobowe?pdf.yes:pdf.no}</p>
  </div>
  <table><thead><tr><th></th>{regimeOrder.map((regime,i)=><th key={regime}>{pdf.regimes[i]}</th>)}</tr></thead><tbody>
   {([[pdf.annualRevenue,"annualRevenue"],[pdf.annualCosts,"annualCosts"],[pdf.social,"social"],[pdf.health,"health"],[pdf.pit,"pit"],[pdf.net,"net"],[pdf.monthly,"monthlyNet"]] as [string,keyof TaxResult][]).map(([label,key])=><tr key={key}><th>{label}</th>{result.map(r=><td key={r.regime}>{money(r[key] as number)}</td>)}</tr>)}
  </tbody></table>
  {preliminary&&<ul className="tax-print-disclaimer">{P.pendingNotes.map(n=><li key={n}>{n}</li>)}</ul>}
  <p className="tax-print-disclaimer">{pdf.disclaimer} ({ui.verified}: {P.verifiedAt})</p>
  <footer>FINBIZ CENTRUM · finbizcentrum.pl · {pdf.contact}</footer>
 </div>}
 </div></section>;
}
