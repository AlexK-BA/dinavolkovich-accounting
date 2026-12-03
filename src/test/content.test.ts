import { describe, expect, it } from "vitest";
import texts from "@/content/texts.json";
import services from "@/content/services.json";
import faq from "@/content/faq.json";
import contacts from "@/content/contacts.json";
import { checkContent } from "../../scripts/content-rules.mjs";

describe("site content", () => {
  it("passes content rules (all languages, no forbidden services)", () => {
    expect(checkContent({ "texts.json": texts, "services.json": services, "faq.json": faq, "contacts.json": contacts })).toEqual([]);
  });

  it("rules catch forbidden services", () => {
    const bad = { "texts.json": { x: { pl: "Konsultacje podatkowe", ru: "Регистрация бизнеса", en: "Business legal support" } } };
    expect(checkContent(bad)).toHaveLength(3);
  });
});
