# FinBiz admin — чат-админка сайта в Telegram

Отдельное приложение (Telegram Mini App) для правки **текстов** сайта finbizcentrum.pl через чат с Claude.

## Как это работает

```
Дина (Telegram) ──► Mini App: логин + пароль ──► /api/chat ──► Claude (только инструменты для текстов)
                                                     │
                                  черновик правок (Redis) ──► «Превью»: ветка content/<логин>-<время> + PR
                                                                     └─► Vercel собирает превью сайта, GitHub Actions — проверки
                                  «Опубликовать» ──► merge PR в main ──► GitHub Pages обновляет сайт
                                  «Отменить» ──► PR закрыт, ветка удалена
                                  «Откатить» (История) ──► новый PR, возвращающий прежние тексты
```

- **Что может клиент:** менять существующие тексты в `src/content/*.json` (тексты интерфейса, страницы услуг, FAQ, контакты), добавлять и удалять вопросы FAQ. Код, дизайн, цвета, фото, структура и юридические тексты недоступны: такие просьбы уходят суперадмину как запрос.
- **Что может суперадмин** (вкладка «Настройки»): модель Claude, лимит токенов на ответ, лимиты запросов в день и токенов в месяц, включить или выключить редактирование, добавить или отключить пользователя, посмотреть расход и запросы клиентов. Ключи API меняются в Vercel (Settings → Environment Variables), не в чате.
- **Кто, что и когда:** каждая правка — отдельный коммит и PR в репозитории. Автор коммита — `<Имя> (via FinBiz admin)`, в сообщении есть трейлеры `Requested-by: <имя> (telegram <id>)` и `Via: finbiz-admin chat`, в описании PR — исходные запросы и список изменений. История публикаций дублируется в Redis для вкладки «История».
- **Защита:**
  - Вход возможен только из Telegram (проверка подписи initData) и только с того Telegram-аккаунта, к которому привязан пользователь, плюс логин и пароль (bcrypt).
  - После 5 неверных попыток вход блокируется на 15 минут. Сессия живёт 12 часов.
  - Перед превью и публикацией контент проверяется общими правилами `scripts/content-rules.mjs`: три языка обязательны, запрещены консультации, налоговые советы, юридические услуги, легализация и регистрация фирм.
  - Публикация возможна только после того, как прошли сборка и тесты сайта.

## Запуск (один раз)

1. **Бот.** В @BotFather: `/newbot` → токен. `/setmenubutton` можно не трогать: кнопку отправляет сам бот по `/start`.
2. **Ключ Claude.** console.anthropic.com → API key. Там же можно поставить месячный лимит расходов.
3. **GitHub-токен.** Fine-grained token только на репозиторий `AlexK-BA/dinavolkovich-accounting`: Contents — Read and write, Pull requests — Read and write, Checks — Read, Deployments — Read.
4. **Vercel.**
   - New Project → тот же репозиторий → Root Directory: `admin`, Framework: Other, без команды сборки.
   - Storage → добавить Upstash Redis (переменные подставятся сами).
5. **Переменные окружения** (Vercel → Settings → Environment Variables):

   | Переменная | Значение |
   | --- | --- |
   | `TELEGRAM_BOT_TOKEN` | токен из п. 1 |
   | `TELEGRAM_WEBHOOK_SECRET` | любая случайная строка |
   | `ANTHROPIC_API_KEY` | ключ из п. 2 |
   | `GITHUB_TOKEN` | токен из п. 3 |
   | `GITHUB_REPO` | `AlexK-BA/dinavolkovich-accounting` |
   | `SESSION_SECRET` | случайная строка, 32+ символа |
   | `SITE_VERCEL_PROJECT` | имя проекта Vercel самого сайта (по нему ищется ссылка на превью), по умолчанию `dinavolkovich-accounting` |
| `ADMIN_URL` | адрес проекта Vercel, например `https://finbiz-admin.vercel.app` |
   | `SUPERADMIN_LOGIN` | твой логин |
   | `SUPERADMIN_PASSWORD_HASH` | `node -e "require('bcryptjs').hash(process.argv[1],10).then(console.log)" 'пароль'` (из папки `admin`) |
   | `SUPERADMIN_TELEGRAM_ID` | твой Telegram ID (бот пришлёт его на `/start`, пока доступа нет) |

   - В проекте **сайта** на Vercel (`dinavolkovich-accounting`) → Settings → Deployment Protection отключи Vercel Authentication для превью, иначе Дина не откроет ссылку на превью без аккаунта Vercel.
6. **Вебхук:**
   `curl "https://api.telegram.org/bot<TOKEN>/setWebhook?url=<ADMIN_URL>/api/telegram&secret_token=<TELEGRAM_WEBHOOK_SECRET>"`
7. **Дина.**
   - Она пишет боту `/start` и получает свой Telegram ID.
   - Ты во вкладке «Настройки» добавляешь пользователя: логин, имя, ID, пароль.
   - Логин и пароль передаёшь ей отдельно.

## Разработка

```
cd admin && npm ci && npm test && npm run typecheck
```

Правила контента живут в `scripts/content-rules.mjs`. Копия в `admin/lib/content-rules.mjs` должна совпадать с ним, это проверяет тест.
