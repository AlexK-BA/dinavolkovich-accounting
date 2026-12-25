/**
 * Contacts live in src/content/contacts.json only. index.html (structured data and the summary for
 * crawlers) and llms.txt take them from there at build time, so a contact edited through
 * Content Pilot changes everywhere at once.
 */
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
// JSON inside <script>: "<" must not be able to close the tag.
const json = (v) => JSON.stringify(v).replace(/</g, "\\u003c");

function postalAddress(address) {
  const m = address.match(/^(.+?),\s*(\d{2}-\d{3})\s+([^,]+)/);
  return m
    ? { streetAddress: m[1], postalCode: m[2], addressLocality: m[3].trim(), addressCountry: "PL" }
    : { streetAddress: address, addressCountry: "PL" };
}

const pairs = (o) => Object.entries(o).map(([k, v]) => `${json(k)}: ${json(v)}`).join(", ");

function values(contacts) {
  const short = contacts.address.replace(/,\s*(Polska|Poland)$/i, "");
  return {
    EMAIL: contacts.email,
    PHONE: contacts.phones[0],
    PHONES: contacts.phones.join(", "),
    PHONES_SHORT: contacts.phones.map((p) => p.replace(/^\+48\s*/, "")).join(", "),
    ADDRESS_SHORT: short,
  };
}

const fill = (text, map) =>
  text.replace(/%CONTACT_([A-Z_]+)%/g, (_, name) => {
    if (!(name in map)) throw new Error(`Unknown placeholder %CONTACT_${name}%`);
    return map[name];
  });

/** Plain text (llms.txt). */
export const fillText = (text, contacts) => fill(text, values(contacts));

/** index.html: JSON inside the ld+json script, escaped text elsewhere. */
export function fillHtml(html, contacts) {
  const v = values(contacts);
  const inJson = {
    ...Object.fromEntries(Object.entries(v).map(([k, x]) => [k, json(x).slice(1, -1)])),
    POSTAL_ADDRESS: pairs(postalAddress(contacts.address)),
    POINTS: contacts.phones
      .map((telephone) => `{"@type": "ContactPoint", "telephone": ${json(telephone)}, "contactType": "customer service", "availableLanguage": ["pl", "ru", "en"]}`)
      .join(", "),
  };
  const inHtml = Object.fromEntries(Object.entries(v).map(([k, x]) => [k, escapeHtml(x)]));
  return html
    .split(/(<script type="application\/ld\+json">[\s\S]*?<\/script>)/)
    .map((part, i) => fill(part, i % 2 ? inJson : inHtml))
    .join("");
}
