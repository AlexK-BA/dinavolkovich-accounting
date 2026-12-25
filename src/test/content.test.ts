import { describe, expect, it } from "vitest";
import texts from "@/content/texts.json";
import services from "@/content/services.json";
import faq from "@/content/faq.json";
import contacts from "@/content/contacts.json";
import { checkContent } from "../../scripts/content-rules.mjs";
import { fillHtml, fillText } from "../../scripts/contact-placeholders.mjs";
import indexHtml from "../../index.html?raw";
import llms from "../../public/llms.txt?raw";

describe("site content", () => {
  it("passes content rules (all languages, no forbidden services)", () => {
    expect(checkContent({ "texts.json": texts, "services.json": services, "faq.json": faq, "contacts.json": contacts })).toEqual([]);
  });

  it("rules catch forbidden services", () => {
    const bad = { "texts.json": { x: { pl: "Konsultacje podatkowe", ru: "Регистрация бизнеса", en: "Business legal support" } } };
    expect(checkContent(bad)).toHaveLength(3);
  });

  it("rules catch a broken e-mail or phone", () => {
    expect(checkContent({ "contacts.json": { ...contacts, email: "office at example.com", phones: ["511 000 000"] } })).toHaveLength(2);
  });

  // A text nobody renders would let the client publish an edit that changes nothing on the site.
  it("every text in texts.json is used by the site", () => {
    const sources = import.meta.glob("/src/{components,pages,lib}/**/*.{ts,tsx}", { query: "?raw", import: "default", eager: true }) as Record<string, string>;
    const code = Object.values(sources).join("\n");
    const dynamic = [/^founder\.b[123]$/, /^about\.e[45]$/]; // t(`founder.${k}`), t(`about.${k}`)
    const reserved = ["contact.submit"]; // used by the contact form in draft PR #24
    const unused = Object.keys(texts).filter((k) => !code.includes(`"${k}"`) && !reserved.includes(k) && !dynamic.some((re) => re.test(k)));
    expect(unused).toEqual([]);
  });
});

describe("contacts in index.html and llms.txt come from contacts.json", () => {
  const changed = { email: "new@example.com", phones: ["+48 500 000 001"], address: "Testowa 5, 11-222 Kraków, Polska" };

  it("an edited contact replaces every old one and keeps the structured data valid", () => {
    const html = fillHtml(indexHtml, changed);
    const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1]);
    expect(ld).toMatchObject({ email: changed.email, telephone: changed.phones[0], address: { streetAddress: "Testowa 5", postalCode: "11-222", addressLocality: "Kraków" } });
    expect(ld.contactPoint.map((c: { telephone: string }) => c.telephone)).toEqual(changed.phones);
    expect(html).toContain("Testowa 5, 11-222 Kraków · tel. 500 000 001");
    for (const out of [html, fillText(llms, changed)]) {
      expect(out).toContain(changed.email);
      expect(out).not.toContain("%CONTACT_");
      for (const old of [contacts.email, ...contacts.phones, contacts.address]) expect(out).not.toContain(old);
    }
  });

  it("markup in a contact cannot break out of the page or the script", () => {
    const html = fillHtml(indexHtml, { ...changed, address: '</script><b>"x"' });
    expect(html).not.toContain("</script><b>");
    expect(() => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)![1])).not.toThrow();
  });
});
