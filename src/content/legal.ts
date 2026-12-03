/**
 * Legal pages: privacy policy (RODO/GDPR) and website terms (regulamin, art. 8
 * of the Polish Act on providing services by electronic means).
 * The Polish version is binding; RU/EN are translations.
 * Effective date and company data must be updated together with any change.
 */
import type { Lang } from "@/lib/i18n";

export type LegalKind = "privacy" | "terms";

export interface LegalDoc {
  title: string;
  effective: string;
  note?: string;
  sections: { h: string; p: string[] }[];
}

const EMAIL = "grossbuh23@gmail.com";
const PHONE = "+48 511 183 644";
const PANEL = "panel.finbizcentrum.pl";

export const LEGAL_PATHS: Record<LegalKind, string> = {
  privacy: "/polityka-prywatnosci",
  terms: "/regulamin",
};

export const LEGAL: Record<Lang, Record<LegalKind, LegalDoc>> = {
  pl: {
    privacy: {
      title: "Polityka prywatności (RODO)",
      effective: "Obowiązuje od 3 grudnia 2026 r.",
      sections: [
        {
          h: "1. Administrator danych",
          p: [
            `Administratorem danych osobowych jest FINBIZ CENTRUM SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ z siedzibą w Warszawie, ul. Chmielna 2/31, 00-020 Warszawa, KRS 0001224296, NIP 5253079744, REGON 54401217000000 („Administrator”).`,
            `Kontakt w sprawach danych osobowych: e-mail ${EMAIL}, tel. ${PHONE}.`,
          ],
        },
        {
          h: "2. Kontakt z biurem",
          p: [
            "Jeżeli kontaktujesz się z nami przez formularz, e-mail, telefon lub Telegram, przetwarzamy dane, które sam podajesz: imię, numer telefonu, adres e-mail, rodzaj działalności i treść wiadomości.",
            `Formularz na stronie nie wysyła danych na nasz serwer — przygotowuje wiadomość e-mail w Twoim programie pocztowym. Wiadomość trafia do nas dopiero po jej wysłaniu przez Ciebie na adres ${EMAIL}.`,
            "Cel: odpowiedź na zapytanie i przygotowanie oferty. Podstawa prawna: art. 6 ust. 1 lit. b RODO (działania przed zawarciem umowy) oraz art. 6 ust. 1 lit. f RODO (prawnie uzasadniony interes — prowadzenie korespondencji).",
          ],
        },
        {
          h: "3. Obsługa klientów biura",
          p: [
            "Dane klientów, którzy zawarli z nami umowę o obsługę księgową, przetwarzamy w celu wykonania umowy (art. 6 ust. 1 lit. b RODO) oraz wypełnienia obowiązków wynikających z przepisów podatkowych i o rachunkowości (art. 6 ust. 1 lit. c RODO). Szczegółowe zasady określa umowa i przekazywana przy niej informacja o przetwarzaniu danych.",
          ],
        },
        {
          h: "4. Panel klienta „Efektywne Biuro Rachunkowe”",
          p: [
            `Klienci biura mogą korzystać z panelu klienta pod adresem ${PANEL}, opartego na systemie „Efektywne Biuro Rachunkowe”. Panel służy do przekazywania dokumentów, komunikacji i rozliczeń z biurem.`,
            "Dostawca systemu przetwarza dane w imieniu Administratora jako podmiot przetwarzający (art. 28 RODO), wyłącznie w zakresie potrzebnym do działania panelu. Logowanie odbywa się danymi przekazanymi klientowi przez biuro.",
          ],
        },
        {
          h: "5. System wFirma",
          p: [
            "Strona zawiera link do logowania w systemie wFirma. To zewnętrzna usługa: konto w wFirma prowadzisz na podstawie umowy z jej operatorem i na jego zasadach, a administratorem danych Twojego konta jest operator wFirma.",
            "Jeżeli udostępniasz biuru dostęp do swojego konta w wFirma, zakres tego dostępu i zasady przetwarzania danych określa umowa o obsługę księgową.",
          ],
        },
        {
          h: "6. Kalkulator",
          p: [
            "Jeżeli na stronie udostępniony jest kalkulator, obliczenia wykonywane są wyłącznie w Twojej przeglądarce. Wpisane kwoty nie są wysyłane do Administratora ani przez niego zapisywane. Raport PDF powstaje lokalnie na Twoim urządzeniu.",
          ],
        },
        {
          h: "7. Odbiorcy danych i przekazywanie poza EOG",
          p: [
            "Dane mogą być przekazywane podmiotom, które świadczą dla nas usługi: dostawcy hostingu strony (GitHub, Inc. — GitHub Pages; serwer może zapisywać adres IP i dane techniczne w logach w celach bezpieczeństwa), dostawcy poczty e-mail (Google) oraz dostawcy panelu klienta. Dane mogą też otrzymać organy uprawnione na podstawie przepisów prawa.",
            "Dostawcy hostingu i poczty mogą przetwarzać dane w Stanach Zjednoczonych. Przekazanie odbywa się na podstawie decyzji Komisji Europejskiej stwierdzającej odpowiedni stopień ochrony (EU-U.S. Data Privacy Framework) lub standardowych klauzul umownych.",
          ],
        },
        {
          h: "8. Okres przechowywania",
          p: [
            "Korespondencję przechowujemy do zakończenia sprawy, a następnie do upływu terminu przedawnienia ewentualnych roszczeń. Dane klientów biura — przez czas trwania umowy oraz przez okres wymagany przepisami podatkowymi i o rachunkowości.",
          ],
        },
        {
          h: "9. Twoje prawa",
          p: [
            "Masz prawo dostępu do danych, ich sprostowania, usunięcia, ograniczenia przetwarzania, przenoszenia oraz prawo sprzeciwu wobec przetwarzania opartego na prawnie uzasadnionym interesie.",
            "Masz prawo wnieść skargę do Prezesa Urzędu Ochrony Danych Osobowych, ul. Stawki 2, 00-193 Warszawa.",
            "Podanie danych jest dobrowolne, ale bez nich nie odpowiemy na zapytanie. Nie podejmujemy decyzji w sposób zautomatyzowany i nie profilujemy.",
          ],
        },
        {
          h: "10. Pliki cookies i pamięć przeglądarki",
          p: [
            "Strona nie używa plików cookies analitycznych ani marketingowych ani narzędzi śledzących.",
            "W pamięci przeglądarki (localStorage) zapisujemy wyłącznie wybrany przez Ciebie język strony. Jest to niezbędne do działania funkcji, z której korzystasz. Możesz usunąć te dane w ustawieniach przeglądarki.",
          ],
        },
        {
          h: "11. Linki zewnętrzne",
          p: [
            "Strona zawiera linki do serwisów zewnętrznych: profilu firmy w Google, Telegramu, systemu wFirma, panelu klienta i strony partnera technologicznego. Po przejściu do nich obowiązują zasady prywatności ich operatorów.",
          ],
        },
        {
          h: "12. Zmiany polityki",
          p: ["O zmianach informujemy, publikując nową wersję na tej stronie z datą obowiązywania."],
        },
      ],
    },
    terms: {
      title: "Regulamin serwisu finbizcentrum.pl",
      effective: "Obowiązuje od 3 grudnia 2026 r.",
      sections: [
        {
          h: "§ 1. Usługodawca",
          p: [
            `Serwis finbizcentrum.pl prowadzi FINBIZ CENTRUM SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ, ul. Chmielna 2/31, 00-020 Warszawa, KRS 0001224296, NIP 5253079744, REGON 54401217000000 („Usługodawca”). Kontakt: ${EMAIL}, tel. ${PHONE}.`,
            "Regulamin określa zasady korzystania z serwisu zgodnie z art. 8 ustawy z dnia 18 lipca 2002 r. o świadczeniu usług drogą elektroniczną.",
          ],
        },
        {
          h: "§ 2. Usługi w serwisie",
          p: [
            "Usługodawca nieodpłatnie udostępnia: informacje o usługach biura rachunkowego; formularz kontaktowy, który przygotowuje wiadomość e-mail w programie pocztowym użytkownika; kalkulator szacunkowy, jeśli jest udostępniony; linki do panelu klienta i systemu wFirma.",
            "Umowa o korzystanie z serwisu zostaje zawarta z chwilą rozpoczęcia korzystania z niego i wygasa z chwilą jego opuszczenia. Przez serwis nie zawiera się umowy o obsługę księgową ani nie dokonuje płatności.",
          ],
        },
        {
          h: "§ 3. Wymagania techniczne",
          p: [
            "Do korzystania z serwisu potrzebne jest urządzenie z dostępem do internetu i aktualna przeglądarka z włączoną obsługą JavaScript. Do wysłania formularza potrzebny jest program pocztowy lub poczta w przeglądarce.",
          ],
        },
        {
          h: "§ 4. Charakter informacji i cen",
          p: [
            "Treści w serwisie mają charakter ogólny i informacyjny. Ceny podane w serwisie są orientacyjne i nie stanowią oferty w rozumieniu art. 66 Kodeksu cywilnego. Zakres i cena usług są ustalane indywidualnie w umowie.",
          ],
        },
        {
          h: "§ 5. Kalkulator — wyłącznie wstępna ocena",
          p: [
            "Wyniki kalkulatora są wyłącznie wstępną, orientacyjną oceną możliwych kwot podatków i składek, obliczoną automatycznie na podstawie danych wpisanych przez użytkownika, aktualnych stawek i uproszczonych założeń.",
            "Wyniki kalkulatora nie stanowią doradztwa podatkowego w rozumieniu ustawy z dnia 5 lipca 1996 r. o doradztwie podatkowym, porady prawnej, usługi księgowej ani rekomendacji wyboru formy opodatkowania. Rzeczywiste zobowiązania mogą się różnić.",
            "Wiążące wyliczenie przygotowuje biuro wyłącznie w ramach umowy o obsługę księgową, po analizie dokumentów. Usługodawca nie odpowiada za decyzje podjęte wyłącznie na podstawie wyników kalkulatora, w granicach dopuszczalnych przez prawo.",
          ],
        },
        {
          h: "§ 6. Systemy zewnętrzne",
          p: [
            `Panel klienta (${PANEL}, system „Efektywne Biuro Rachunkowe”) jest przeznaczony dla klientów biura; dostęp otrzymują oni od biura. Korzystanie z panelu odbywa się także na zasadach określonych przez dostawcę systemu.`,
            "System wFirma jest usługą zewnętrznego operatora, z której użytkownik korzysta na podstawie umowy z tym operatorem i na jego warunkach. Usługodawca nie odpowiada za dostępność i działanie systemów zewnętrznych.",
          ],
        },
        {
          h: "§ 7. Zasady korzystania",
          p: ["Zabronione jest dostarczanie przez użytkownika treści o charakterze bezprawnym oraz działania zakłócające pracę serwisu."],
        },
        {
          h: "§ 8. Reklamacje",
          p: [
            `Reklamacje dotyczące działania serwisu można zgłaszać na adres ${EMAIL}. Zgłoszenie powinno zawierać opis problemu i dane kontaktowe. Odpowiadamy w ciągu 14 dni od otrzymania reklamacji.`,
          ],
        },
        {
          h: "§ 9. Prawa autorskie",
          p: ["Treści i elementy graficzne serwisu są chronione prawem autorskim. Ich kopiowanie w celach innych niż własny użytek wymaga zgody Usługodawcy."],
        },
        {
          h: "§ 10. Dane osobowe",
          p: ["Zasady przetwarzania danych osobowych opisuje Polityka prywatności."],
        },
        {
          h: "§ 11. Postanowienia końcowe",
          p: [
            "Regulamin podlega prawu polskiemu. Postanowienia regulaminu nie ograniczają praw konsumentów wynikających z bezwzględnie obowiązujących przepisów.",
            "O zmianie regulaminu informujemy, publikując nową wersję w serwisie z datą obowiązywania. Wersje rosyjska i angielska są tłumaczeniami; w razie rozbieżności rozstrzyga wersja polska.",
          ],
        },
      ],
    },
  },
  ru: {
    privacy: {
      title: "Политика конфиденциальности (RODO / GDPR)",
      effective: "Действует с 3 декабря 2026 г.",
      note: "Перевод. Юридическую силу имеет польская версия.",
      sections: [
        {
          h: "1. Администратор данных",
          p: [
            "Администратор персональных данных — FINBIZ CENTRUM SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ, ul. Chmielna 2/31, 00-020 Warszawa, KRS 0001224296, NIP 5253079744, REGON 54401217000000 («Администратор»).",
            `Контакт по вопросам персональных данных: e-mail ${EMAIL}, тел. ${PHONE}.`,
          ],
        },
        {
          h: "2. Обращения в бюро",
          p: [
            "Когда вы связываетесь с нами через форму, e-mail, телефон или Telegram, мы обрабатываем данные, которые вы сами сообщаете: имя, телефон, e-mail, вид деятельности и текст сообщения.",
            `Форма на сайте не отправляет данные на наш сервер — она открывает письмо в вашей почтовой программе. Письмо приходит к нам только после того, как вы сами отправите его на ${EMAIL}.`,
            "Цель: ответ на запрос и подготовка предложения. Основание: ст. 6 п. 1 лит. b RODO (действия до заключения договора) и ст. 6 п. 1 лит. f RODO (законный интерес — ведение переписки).",
          ],
        },
        {
          h: "3. Обслуживание клиентов бюро",
          p: [
            "Данные клиентов, заключивших договор на бухгалтерское обслуживание, обрабатываются для исполнения договора (ст. 6 п. 1 лит. b RODO) и выполнения обязанностей по налоговому и бухгалтерскому законодательству (ст. 6 п. 1 лит. c RODO). Подробности — в договоре и прилагаемой к нему информации об обработке данных.",
          ],
        },
        {
          h: "4. Кабинет клиента «Efektywne Biuro Rachunkowe»",
          p: [
            `Клиенты бюро могут пользоваться кабинетом клиента по адресу ${PANEL} на базе системы «Efektywne Biuro Rachunkowe»: передача документов, переписка и расчёты с бюро.`,
            "Поставщик системы обрабатывает данные по поручению Администратора как обработчик (ст. 28 RODO) и только в объёме, необходимом для работы кабинета. Данные для входа клиент получает от бюро.",
          ],
        },
        {
          h: "5. Система wFirma",
          p: [
            "На сайте есть ссылка для входа в систему wFirma. Это внешний сервис: аккаунт в wFirma вы ведёте по договору с её оператором и на его условиях, администратор данных вашего аккаунта — оператор wFirma.",
            "Если вы даёте бюро доступ к своему аккаунту в wFirma, объём доступа и правила обработки данных определяет договор на бухгалтерское обслуживание.",
          ],
        },
        {
          h: "6. Калькулятор",
          p: [
            "Если на сайте доступен калькулятор, расчёты выполняются только в вашем браузере. Введённые суммы не передаются Администратору и не сохраняются им. PDF-отчёт создаётся на вашем устройстве.",
          ],
        },
        {
          h: "7. Получатели данных и передача за пределы ЕЭЗ",
          p: [
            "Данные могут получать наши поставщики услуг: хостинг сайта (GitHub, Inc. — GitHub Pages; сервер может записывать IP-адрес и технические данные в журналы в целях безопасности), почтовый сервис (Google) и поставщик кабинета клиента, а также органы, уполномоченные по закону.",
            "Хостинг и почтовый сервис могут обрабатывать данные в США. Передача осуществляется на основании решения Европейской комиссии об адекватном уровне защиты (EU-U.S. Data Privacy Framework) или стандартных договорных положений.",
          ],
        },
        {
          h: "8. Срок хранения",
          p: [
            "Переписку храним до завершения вопроса, затем до истечения срока давности возможных требований. Данные клиентов — в течение действия договора и срока, установленного налоговым и бухгалтерским законодательством.",
          ],
        },
        {
          h: "9. Ваши права",
          p: [
            "Вы вправе получить доступ к данным, исправить, удалить их, ограничить обработку, перенести данные, а также возразить против обработки на основании законного интереса.",
            "Вы вправе подать жалобу Председателю Управления по защите персональных данных (UODO), ul. Stawki 2, 00-193 Warszawa.",
            "Предоставление данных добровольно, но без них мы не сможем ответить на запрос. Автоматизированных решений и профилирования нет.",
          ],
        },
        {
          h: "10. Cookies и память браузера",
          p: [
            "Сайт не использует аналитические и маркетинговые cookies и инструменты отслеживания.",
            "В памяти браузера (localStorage) сохраняется только выбранный вами язык сайта — это необходимо для работы выбранной вами функции. Эти данные можно удалить в настройках браузера.",
          ],
        },
        {
          h: "11. Внешние ссылки",
          p: [
            "На сайте есть ссылки на внешние сервисы: профиль компании в Google, Telegram, систему wFirma, кабинет клиента и сайт технологического партнёра. После перехода действуют правила их операторов.",
          ],
        },
        {
          h: "12. Изменения политики",
          p: ["Об изменениях сообщаем, публикуя новую версию на этой странице с датой вступления в силу."],
        },
      ],
    },
    terms: {
      title: "Правила пользования сайтом finbizcentrum.pl",
      effective: "Действуют с 3 декабря 2026 г.",
      note: "Перевод. Юридическую силу имеет польская версия.",
      sections: [
        {
          h: "§ 1. Владелец сайта",
          p: [
            `Сайт finbizcentrum.pl ведёт FINBIZ CENTRUM SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ, ul. Chmielna 2/31, 00-020 Warszawa, KRS 0001224296, NIP 5253079744, REGON 54401217000000. Контакт: ${EMAIL}, тел. ${PHONE}.`,
            "Правила установлены в соответствии со ст. 8 польского закона от 18 июля 2002 г. об оказании услуг электронным способом.",
          ],
        },
        {
          h: "§ 2. Что доступно на сайте",
          p: [
            "Бесплатно доступны: информация об услугах бюро; форма связи, которая открывает письмо в почтовой программе пользователя; ориентировочный калькулятор, если он доступен; ссылки на кабинет клиента и систему wFirma.",
            "Через сайт не заключается договор на бухгалтерское обслуживание и не проводятся платежи.",
          ],
        },
        {
          h: "§ 3. Технические требования",
          p: ["Нужны устройство с доступом к интернету и современный браузер с включённым JavaScript; для отправки формы — почтовая программа или веб-почта."],
        },
        {
          h: "§ 4. Информация и цены",
          p: [
            "Материалы сайта носят общий информационный характер. Указанные цены ориентировочные и не являются офертой по ст. 66 Гражданского кодекса Польши. Объём и цена услуг определяются в договоре индивидуально.",
          ],
        },
        {
          h: "§ 5. Калькулятор — только предварительная оценка",
          p: [
            "Результаты калькулятора — только предварительная ориентировочная оценка возможных сумм налогов и взносов, рассчитанная автоматически по введённым пользователем данным, актуальным ставкам и упрощённым допущениям.",
            "Результаты не являются налоговой консультацией (doradztwo podatkowe) в смысле польского закона от 5 июля 1996 г. о налоговом консультировании, юридической консультацией, бухгалтерской услугой или рекомендацией выбора формы налогообложения. Фактические обязательства могут отличаться.",
            "Обязывающий расчёт бюро готовит только в рамках договора на бухгалтерское обслуживание после анализа документов. Владелец сайта не отвечает за решения, принятые только на основании результатов калькулятора, в пределах, допускаемых законом.",
          ],
        },
        {
          h: "§ 6. Внешние системы",
          p: [
            `Кабинет клиента (${PANEL}, система «Efektywne Biuro Rachunkowe») предназначен для клиентов бюро, доступ выдаёт бюро. Пользование кабинетом также регулируется правилами поставщика системы.`,
            "wFirma — сервис внешнего оператора, которым пользователь пользуется по договору с этим оператором и на его условиях. Владелец сайта не отвечает за доступность и работу внешних систем.",
          ],
        },
        {
          h: "§ 7. Правила пользования",
          p: ["Запрещено размещать противоправный контент и мешать работе сайта."],
        },
        {
          h: "§ 8. Жалобы",
          p: [`Жалобы на работу сайта направляйте на ${EMAIL} с описанием проблемы и контактами. Отвечаем в течение 14 дней.`],
        },
        {
          h: "§ 9. Авторские права",
          p: ["Материалы и графика сайта защищены авторским правом. Копирование не для личного использования — только с согласия владельца сайта."],
        },
        {
          h: "§ 10. Персональные данные",
          p: ["Правила обработки персональных данных изложены в Политике конфиденциальности."],
        },
        {
          h: "§ 11. Заключительные положения",
          p: [
            "Применяется польское право. Правила не ограничивают права потребителей, предусмотренные императивными нормами.",
            "Об изменениях сообщаем, публикуя новую версию с датой вступления в силу. При расхождениях действует польская версия.",
          ],
        },
      ],
    },
  },
  en: {
    privacy: {
      title: "Privacy policy (GDPR)",
      effective: "Effective from 3 December 2026.",
      note: "Translation. The Polish version is binding.",
      sections: [
        {
          h: "1. Controller",
          p: [
            "The controller of personal data is FINBIZ CENTRUM SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ, ul. Chmielna 2/31, 00-020 Warsaw, KRS 0001224296, NIP 5253079744, REGON 54401217000000 (the “Controller”).",
            `Data protection contact: e-mail ${EMAIL}, phone ${PHONE}.`,
          ],
        },
        {
          h: "2. Contacting the office",
          p: [
            "When you contact us via the form, e-mail, phone or Telegram, we process the data you provide: name, phone number, e-mail address, type of business and message content.",
            `The form on this site does not send data to our server — it prepares an e-mail in your mail program. We receive it only after you send it to ${EMAIL}.`,
            "Purpose: replying to your enquiry and preparing an offer. Legal basis: Art. 6(1)(b) GDPR (steps prior to a contract) and Art. 6(1)(f) GDPR (legitimate interest in handling correspondence).",
          ],
        },
        {
          h: "3. Clients of the office",
          p: [
            "Data of clients with an accounting services agreement is processed to perform the agreement (Art. 6(1)(b) GDPR) and to meet obligations under tax and accounting law (Art. 6(1)(c) GDPR). Details are set out in the agreement and the information notice provided with it.",
          ],
        },
        {
          h: "4. Client panel “Efektywne Biuro Rachunkowe”",
          p: [
            `Clients can use the client panel at ${PANEL}, based on the “Efektywne Biuro Rachunkowe” system, to exchange documents, communicate and settle accounts with the office.`,
            "The system provider processes data on behalf of the Controller as a processor (Art. 28 GDPR), only to the extent needed to run the panel. Login details are provided by the office.",
          ],
        },
        {
          h: "5. wFirma",
          p: [
            "The site links to the wFirma login page. wFirma is an external service: you use your wFirma account under an agreement with its operator and on its terms, and the operator is the controller of your account data.",
            "If you give the office access to your wFirma account, the scope of that access and the data processing rules are set out in the accounting services agreement.",
          ],
        },
        {
          h: "6. Calculator",
          p: [
            "If a calculator is available on the site, all calculations run only in your browser. The amounts you enter are not sent to or stored by the Controller. The PDF report is generated on your device.",
          ],
        },
        {
          h: "7. Recipients and transfers outside the EEA",
          p: [
            "Data may be disclosed to our service providers: website hosting (GitHub, Inc. — GitHub Pages; the server may log IP addresses and technical data for security), e-mail (Google) and the client panel provider, and to authorities entitled by law.",
            "Hosting and e-mail providers may process data in the United States, based on the European Commission adequacy decision (EU-U.S. Data Privacy Framework) or standard contractual clauses.",
          ],
        },
        {
          h: "8. Retention",
          p: [
            "Correspondence is kept until the matter is closed and then until any claims become time-barred. Client data is kept for the term of the agreement and the period required by tax and accounting law.",
          ],
        },
        {
          h: "9. Your rights",
          p: [
            "You have the right to access, rectify and erase your data, to restrict processing, to data portability and to object to processing based on legitimate interest.",
            "You may lodge a complaint with the President of the Personal Data Protection Office (UODO), ul. Stawki 2, 00-193 Warsaw.",
            "Providing data is voluntary, but we cannot reply without it. We do not use automated decision-making or profiling.",
          ],
        },
        {
          h: "10. Cookies and browser storage",
          p: [
            "The site does not use analytics or marketing cookies or tracking tools.",
            "Browser storage (localStorage) keeps only the site language you selected, which is necessary for the feature you use. You can clear it in your browser settings.",
          ],
        },
        {
          h: "11. External links",
          p: [
            "The site links to external services: the company's Google profile, Telegram, wFirma, the client panel and the technology partner's site. Their operators' privacy rules apply once you leave this site.",
          ],
        },
        {
          h: "12. Changes",
          p: ["We announce changes by publishing a new version on this page with its effective date."],
        },
      ],
    },
    terms: {
      title: "Website terms of use — finbizcentrum.pl",
      effective: "Effective from 3 December 2026.",
      note: "Translation. The Polish version is binding.",
      sections: [
        {
          h: "§ 1. Service provider",
          p: [
            `finbizcentrum.pl is run by FINBIZ CENTRUM SPÓŁKA Z OGRANICZONĄ ODPOWIEDZIALNOŚCIĄ, ul. Chmielna 2/31, 00-020 Warsaw, KRS 0001224296, NIP 5253079744, REGON 54401217000000. Contact: ${EMAIL}, phone ${PHONE}.`,
            "These terms are issued under Art. 8 of the Polish Act of 18 July 2002 on providing services by electronic means.",
          ],
        },
        {
          h: "§ 2. Services on the site",
          p: [
            "Free of charge: information about the office's services; a contact form that prepares an e-mail in the user's mail program; an estimate calculator, if available; links to the client panel and wFirma.",
            "No accounting services agreement is concluded and no payments are made through the site.",
          ],
        },
        {
          h: "§ 3. Technical requirements",
          p: ["A device with internet access and an up-to-date browser with JavaScript enabled; a mail program or webmail to send the form."],
        },
        {
          h: "§ 4. Information and prices",
          p: [
            "Content on the site is general information. Prices shown are indicative and are not an offer within the meaning of Art. 66 of the Polish Civil Code. Scope and price are agreed individually in a contract.",
          ],
        },
        {
          h: "§ 5. Calculator — preliminary estimate only",
          p: [
            "Calculator results are only a preliminary, indicative estimate of possible tax and contribution amounts, calculated automatically from the data entered by the user, current rates and simplified assumptions.",
            "Results are not tax advice (doradztwo podatkowe) within the meaning of the Polish Act of 5 July 1996 on tax advisory services, legal advice, an accounting service or a recommendation of a taxation form. Actual liabilities may differ.",
            "A binding calculation is prepared by the office only under an accounting services agreement after reviewing documents. The service provider is not liable for decisions made solely on the basis of calculator results, to the extent permitted by law.",
          ],
        },
        {
          h: "§ 6. External systems",
          p: [
            `The client panel (${PANEL}, “Efektywne Biuro Rachunkowe” system) is for the office's clients, who receive access from the office. Its use is also governed by the system provider's terms.`,
            "wFirma is a service of an external operator, used under an agreement with that operator and on its terms. The service provider is not responsible for the availability or operation of external systems.",
          ],
        },
        {
          h: "§ 7. Acceptable use",
          p: ["Users must not provide unlawful content or disrupt the operation of the site."],
        },
        {
          h: "§ 8. Complaints",
          p: [`Complaints about the site can be sent to ${EMAIL} with a description and contact details. We reply within 14 days.`],
        },
        {
          h: "§ 9. Copyright",
          p: ["Site content and graphics are protected by copyright. Copying for purposes other than personal use requires the service provider's consent."],
        },
        {
          h: "§ 10. Personal data",
          p: ["Personal data processing is described in the Privacy policy."],
        },
        {
          h: "§ 11. Final provisions",
          p: [
            "Polish law applies. These terms do not limit consumer rights under mandatory provisions.",
            "We announce changes by publishing a new version with its effective date. In case of discrepancies, the Polish version prevails.",
          ],
        },
      ],
    },
  },
};
