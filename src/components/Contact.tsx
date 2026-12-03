import contacts from "@/content/contacts.json";
import { Link } from "react-router-dom";

import { motion } from "framer-motion";
import { Mail, Phone, MapPin, Clock, Send } from "lucide-react";
import { GOOGLE_PROFILE_URL, TELEGRAM_URL } from "@/lib/links";
import { useI18n } from "@/lib/i18n";

const Contact = () => {
  const { t, lang } = useI18n();
  const selectedService = new URLSearchParams(window.location.search).get("service");
  const serviceName: Record<string,string> = {jdg:"JDG", "jdg-vat":"JDG + VAT", "sp-z-oo":"Sp. z o.o.", "kadry-place":"Kadry i płace"};

  const serviceOption = selectedService && serviceName[selectedService] ? selectedService : "";

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const chosenType = String(data.get("type") || "");
    const subject = encodeURIComponent("Zapytanie FINBIZ CENTRUM — " + (serviceName[chosenType] || chosenType));
    const body = encodeURIComponent(["Imię: " + String(data.get("name") || ""), "Telefon: " + String(data.get("phone") || ""), "Email: " + String(data.get("email") || ""), "Rodzaj: " + (serviceName[chosenType] || chosenType), "", String(data.get("message") || "")].join("\n"));
    window.location.href = `mailto:${contacts.email}?subject=${subject}&body=${body}`;
  };

  return (
    <section id="contact" className="section-padding bg-card">
      <div className="max-w-7xl mx-auto">
        <div className="text-center mb-16">
          <div className="gold-line w-16 mx-auto mb-4" />
          <h2 className="text-3xl md:text-4xl font-bold text-foreground">{t("contact.title")}</h2>
          <p className="mt-4 text-muted-foreground">{t("contact.desc")}</p>
        </div>
        <div className="grid lg:grid-cols-2 gap-12">
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5 }}>
            {(
              <form onSubmit={handleSubmit} className="space-y-5">
                <p className="text-sm text-muted-foreground">{lang === "pl" ? "Formularz przygotowuje wiadomość w Twojej aplikacji pocztowej. Aby wysłać zapytanie, zatwierdź wysyłkę w aplikacji e-mail." : lang === "ru" ? "Форма откроет подготовленное письмо в вашей почтовой программе. Для отправки подтвердите отправку в ней." : "This form opens a prepared message in your email app. Confirm sending there to submit your enquiry."}</p>
                <div className="grid sm:grid-cols-2 gap-5">
                  <div>
                    <label className="text-sm font-medium text-foreground mb-1.5 block">{t("contact.name")}</label>
                    <input name="name" type="text" required className="w-full px-4 py-3 rounded-md border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" placeholder={t("contact.name.ph")} />
                  </div>
                  <div>
                    <label className="text-sm font-medium text-foreground mb-1.5 block">{t("contact.phone")}</label>
                    <input name="phone" type="tel" required className="w-full px-4 py-3 rounded-md border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" placeholder="+48..." />
                  </div>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">{t("contact.email")}</label>
                  <input name="email" type="email" className="w-full px-4 py-3 rounded-md border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/30" placeholder="email@example.com" />
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">{t("contact.type")}</label>
                  <select name="type" defaultValue={serviceOption} className="w-full px-4 py-3 rounded-md border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/30">
                    {serviceOption && !["jdg", "sp-z-oo", "plan"].includes(serviceOption) && <option value={serviceOption}>{serviceName[serviceOption]}</option>}
                    <option value="jdg">{t("contact.type.jdg")}</option>
                    <option value="sp-z-oo">{t("contact.type.sp")}</option>
                    <option value="plan">{t("contact.type.plan")}</option>
                    <option value="other">{t("contact.type.other")}</option>
                  </select>
                </div>
                <div>
                  <label className="text-sm font-medium text-foreground mb-1.5 block">{t("contact.message")}</label>
                  <textarea name="message" defaultValue={selectedService && serviceName[selectedService] ? `Zapytanie dotyczące usługi: ${serviceName[selectedService]}` : ""} rows={4} className="w-full px-4 py-3 rounded-md border border-border bg-background text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none" placeholder={t("contact.message.ph")} />
                </div>
                <button type="submit" className="w-full bg-primary text-primary-foreground py-3.5 rounded-md text-sm font-semibold hover:bg-primary/90 transition-colors flex items-center justify-center gap-2">
                  <Send className="w-4 h-4" />
                  {lang === "pl" ? "Otwórz wiadomość e-mail" : lang === "ru" ? "Открыть письмо для отправки" : "Open email to send"}
                </button>
                <p className="text-xs text-muted-foreground">{t("contact.privacyNote")} <Link to="/polityka-prywatnosci" className="underline">{t("footer.privacy")}</Link>.</p>
              </form>
            )}
          </motion.div>
          <motion.div initial={{ opacity: 0, y: 20 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ duration: 0.5, delay: 0.1 }} className="space-y-8">
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0"><MapPin className="w-5 h-5 text-primary" /></div>
              <div>
                <h4 className="font-semibold text-foreground text-sm">{t("contact.address")}</h4>
                <p className="text-sm text-muted-foreground mt-1">{t("contact.addressNote")}: {contacts.address}</p>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0"><Phone className="w-5 h-5 text-primary" /></div>
              <div>
                <h4 className="font-semibold text-foreground text-sm">{t("contact.phone")}</h4>
                {contacts.phones.map((p) => <a key={p} href={`tel:${p.replace(/\s/g, "")}`} className="text-sm text-muted-foreground mt-1 block hover:text-primary transition-colors">{p}</a>)}
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0"><Mail className="w-5 h-5 text-primary" /></div>
              <div>
                <h4 className="font-semibold text-foreground text-sm">{t("contact.email")}</h4>
                <a href={`mailto:${contacts.email}`} className="text-sm text-muted-foreground mt-1 block hover:text-primary transition-colors">{contacts.email}</a>
              </div>
            </div>
            <div className="flex gap-4">
              <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center flex-shrink-0"><Clock className="w-5 h-5 text-primary" /></div>
              <div>
                <h4 className="font-semibold text-foreground text-sm">{t("contact.hours")}</h4>
                <p className="text-sm text-muted-foreground mt-1">{t("contact.hours.val")}</p>
              </div>
            </div>
            <div className="flex gap-3 pt-4">
              <a href={TELEGRAM_URL} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 rounded-md border border-border text-sm font-medium text-foreground hover:border-primary hover:text-primary transition-colors">Telegram</a>
              <a href={GOOGLE_PROFILE_URL} target="_blank" rel="noopener noreferrer" className="px-5 py-2.5 rounded-md border border-border text-sm font-medium text-foreground hover:border-primary hover:text-primary transition-colors">{t("contact.google")}</a>
              <a href="tel:511183644" className="px-5 py-2.5 rounded-md border border-border text-sm font-medium text-foreground hover:border-primary hover:text-primary transition-colors">{t("contact.call")}</a>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default Contact;
