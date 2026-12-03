# Site content

Everything a client can change without touching code lives here.
The chat admin [ContentPort](https://github.com/AlexK-BA/contentport) (private) may edit **only** these JSON files.

| File | What it holds |
| --- | --- |
| `texts.json` | All interface texts: `"key": { "pl", "ru", "en" }` |
| `services.json` | Service pages per language: title, description, scope list |
| `faq.json` | FAQ: `[{ "q": {pl,ru,en}, "a": {pl,ru,en} }]` |
| `contacts.json` | E-mail, phones, address |

Rules: keep all three languages; do not add tax advice, legal services or
company registration (the office does not provide them).
`legal.ts` (privacy policy, terms) is **not** editable through the chat.
