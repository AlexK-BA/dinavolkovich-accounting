import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { useI18n } from "@/lib/i18n";
import { usePageMeta } from "@/lib/usePageMeta";
import { LEGAL, LEGAL_PATHS, type LegalKind } from "@/content/legal";

export default function LegalPage({ kind }: { kind: LegalKind }) {
  const { lang } = useI18n();
  const doc = LEGAL[lang][kind];
  usePageMeta(doc.title, LEGAL_PATHS[kind]);
  const other: LegalKind = kind === "privacy" ? "terms" : "privacy";
  return (
    <div className="min-h-screen bg-background text-foreground">
      <Header />
      <main className="max-w-3xl mx-auto px-5 pt-28 pb-16">
        <h1 className="text-3xl md:text-4xl font-bold mb-3">{doc.title}</h1>
        <p className="text-sm text-muted-foreground">{doc.effective}</p>
        {doc.note && <p className="text-sm text-muted-foreground mt-1">{doc.note}</p>}
        <article className="mt-8 space-y-7">
          {doc.sections.map(section => (
            <section key={section.h}>
              <h2 className="font-semibold text-xl mb-3">{section.h}</h2>
              <div className="space-y-3">
                {section.p.map((text, i) => (
                  <p key={i} className="text-sm md:text-base text-muted-foreground leading-relaxed">{text}</p>
                ))}
              </div>
            </section>
          ))}
        </article>
        <p className="mt-10 text-sm">
          <Link className="text-primary underline underline-offset-4" to={LEGAL_PATHS[other]}>{LEGAL[lang][other].title}</Link>
        </p>
      </main>
      <Footer />
    </div>
  );
}
