/**
 * Content rules shared by the site tests, CI and the chat admin.
 * The office provides accounting and payroll only: no tax advice,
 * legal services, legalization help or company registration.
 */
export const LANGS = ["pl", "ru", "en"];

export const FORBIDDEN = [
  { re: /konsultac|консультац|consultation|consulting/iu, why: "consultations (not offered)" },
  { re: /doradztw\p{L}* podatkow|doradc\p{L}* podatkow|tax advi[cs]|налогов\p{L}* консульт/iu, why: "tax advice (doradztwo podatkowe is reserved)" },
  { re: /wsparcie prawne|pomoc prawn|legal support|юридическ\p{L}* (поддержк|помощ)/iu, why: "legal services (not offered)" },
  { re: /legalizac|легализац|legalization|legalisation/iu, why: "legalization help (not offered)" },
  { re: /rejestracj\p{L}* (firm|działalno|spółk|jdg)|регистрац\p{L}* (бизнес|фирм|компан|jdg)|business registration|company registration(?! documents)|zakładani\p{L}* (firm|spółk)/iu, why: "company registration (not offered)" },
];

function strings(value, path, out) {
  if (typeof value === "string") out.push([path, value]);
  else if (Array.isArray(value)) value.forEach((v, i) => strings(v, `${path}[${i}]`, out));
  else if (value && typeof value === "object") for (const [k, v] of Object.entries(value)) strings(v, path ? `${path}.${k}` : k, out);
  return out;
}

/** Returns a list of problems; empty list = content is OK. */
export function checkContent(files) {
  const problems = [];
  for (const [file, data] of Object.entries(files)) {
    for (const [path, text] of strings(data, "", [])) {
      for (const rule of FORBIDDEN) if (rule.re.test(text)) problems.push(`${file}: ${path}: ${rule.why}: "${text.slice(0, 80)}"`);
    }
  }
  const texts = files["texts.json"];
  if (texts) for (const [key, tr] of Object.entries(texts)) for (const l of LANGS) if (!tr?.[l]?.trim()) problems.push(`texts.json: ${key}: missing ${l}`);
  const faq = files["faq.json"];
  if (faq) faq.forEach((it, i) => { for (const l of LANGS) if (!it.q?.[l]?.trim() || !it.a?.[l]?.trim()) problems.push(`faq.json: [${i}]: missing ${l}`); });
  const services = files["services.json"];
  if (services) for (const l of LANGS) if (!services[l]) problems.push(`services.json: missing ${l}`);
  const contacts = files["contacts.json"];
  if (contacts && (!contacts.email || !contacts.phones?.length)) problems.push("contacts.json: email and at least one phone required");
  // They become mailto:/tel: links and structured data for search engines.
  if (contacts?.email && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>"]+$/.test(contacts.email)) problems.push(`contacts.json: not an e-mail: "${contacts.email}"`);
  for (const p of contacts?.phones ?? []) if (!/^\+\d[\d ]{7,18}$/.test(p)) problems.push(`contacts.json: phone must look like "+48 000 000 000": "${p}"`);
  return problems;
}
