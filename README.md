# KBot — Telegram Mini App для записи клиентов

Мультитенантный сервис записи для малого бизнеса (салоны, мастера, репетиторы): владелец настраивает услуги и расписание, клиент записывается через Telegram Mini App, бот шлёт уведомления обеим сторонам.

## Архитектура

```
apps/
  server   — NestJS: REST API + Telegram-бот (grammY) в одном процессе, Prisma/Postgres
  webapp   — React + Vite Mini App: клиентский флоу записи и админ-панель владельца
packages/
  shared   — общие TS-типы и enum'ы между server и webapp
```

- **Один Telegram-бот на всю платформу.** Каждый бизнес получает свою ссылку `t.me/<bot>?startapp=<slug>` — по ней Mini App открывается сразу в контексте клиента этого бизнеса (Telegram передаёт `slug` в `start_param` подписанного `initData`). Если Mini App открыт без параметра (через кнопку меню бота) — это вход владельца: создание бизнеса или админ-панель.
- **Авторизация** — только через `initData` (подпись Telegram, см. `X-Telegram-Init-Data` заголовок), отдельного логина нет. Одинаково работает и для клиента, и для владельца.
- **Один мастер/ресурс на бизнес** в тарифе Basic — календарь бизнеса общий, без учёта нескольких сотрудников. Таблица `business_members` уже хранит роли (`owner`/`staff`), так что поддержка нескольких мастеров в будущем не потребует миграции схемы.
- **Точки расширения:**
  - `src/calendar-integration/` — интерфейс `CalendarProvider`, которым пользуется расчёт доступности (`AvailabilityService`) и создание брони. Единственная реализация — `GoogleCalendarProvider`: она сама смотрит в таблицу `calendar_integrations` и для businessId без активной интеграции (`syncEnabled = false`/нет строки) ведёт себя как no-op — Basic ничего не замечает и не трогает Google API. См. «Google Calendar sync» ниже про настройку OAuth.
  - `src/automation/` — все события бронирования (`booking.created/canceled/rescheduled`) пишутся в outbox-таблицу `domain_events`. Для Enterprise-автоматизации (CRM, отчёты) достаточно добавить обработчик, читающий эту таблицу, не трогая код бронирования.

## Локальный запуск

### Требования
- Node.js ≥ 20
- Docker (для Postgres) — либо своя локальная Postgres
- Бот в Telegram: создайте через [@BotFather](https://t.me/BotFather) (`/newbot`), сохраните токен
- Для теста внутри Telegram нужен публичный HTTPS-туннель (ngrok/Cloudflare Tunnel) — Telegram не открывает Mini App и не шлёт webhook на `localhost`

### Шаги

```bash
npm install
cp .env.example .env      # заполните BOT_TOKEN как минимум
docker compose up -d      # поднимает Postgres на localhost:5432

npm run build:shared
npm run prisma:migrate    # применяет схему БД
npm run prisma:seed       # опционально: демо-бизнес "demo-salon"

npm run dev:server        # http://localhost:3000, API на /api
npm run dev:webapp        # http://localhost:5173
```

### Тест внутри Telegram

1. Запустите туннель для фронтенда и для бэкенда (два туннеля, либо задеплойте бэкенд и держите локально только фронт — см. раздел «Деплой»):
   ```bash
   ngrok http 5173   # → WEBAPP_URL
   ngrok http 3000   # → для BOT_WEBHOOK_URL
   ```
2. В `.env` пропишите:
   - `WEBAPP_URL=https://<ngrok-frontend>.ngrok-free.app`
   - `BOT_WEBHOOK_URL=https://<ngrok-backend>.ngrok-free.app/api/bot/webhook`
   - `BOT_WEBHOOK_SECRET` — любая случайная строка (рекомендуется)
3. Перезапустите сервер (`npm run dev:server`) — при старте он сам вызовет `setWebhook` и настроит кнопку меню бота на `WEBAPP_URL`.
4. Откройте бота в Telegram, нажмите `/start`, затем кнопку меню — откроется онбординг создания бизнеса.
5. После создания бизнеса скопируйте его `slug` (виден в форме) и отправьте себе (или тестовому аккаунту) ссылку `t.me/<bot_username>?startapp=<slug>` — по ней открывается клиентский флоу записи.

Без бэкенд-туннеля можно разрабатывать UI Mini App локально в обычной вкладке браузера (`npm run dev:webapp`) — `src/telegram/webApp.ts` подставляет мок вместо `window.Telegram.WebApp`, можно передать `?start_param=demo-salon&mockInitData=...` в URL для отладки конкретного экрана.

## Деплой

Рекомендуемая связка — минимум конфигурации, оба сервиса сами дают HTTPS:

- **apps/server + Postgres → Railway.** Новый проект → Add Postgres (даёт `DATABASE_URL` автоматически, подставьте его как есть в переменные сервиса) → Add Service → Deploy from repo, Railway найдёт `Dockerfile` в корне репозитория сам (root Dockerfile, build context — весь монорепозиторий, это уже настроено). Пропишите остальные переменные окружения из `.env.example` (`BOT_TOKEN`, `WEBAPP_URL`, `BOT_WEBHOOK_URL`, `BOT_WEBHOOK_SECRET`, `PORT` не нужен — Railway сам подставит `$PORT`, но код и так уважает `process.env.PORT`). Миграции (`prisma migrate deploy`) запускаются автоматически при каждом старте контейнера — см. `CMD` в Dockerfile. Настройте Healthcheck Path = `/health` в настройках сервиса.
- **apps/webapp → Vercel.** Import repo → Root Directory = `apps/webapp` (в `apps/webapp/vercel.json` уже прописаны build/install-команды, которые уходят в корень монорепо за `packages/shared`). Единственная переменная окружения — `VITE_API_BASE_URL` = `https://<ваш-railway-домен>/api`.
- В `apps/server` переменные `WEBAPP_URL` и `BOT_WEBHOOK_URL` должны указывать на финальные HTTPS-домены Vercel/Railway — сервис сам вызывает `setWebhook`/`setChatMenuButton` при старте.

## Как добавить новый бизнес

Штатный способ — через сам продукт, ручных действий в БД не требуется:

1. Владелец нового бизнеса открывает бота, жмёт кнопку меню (Mini App без `start_param`).
2. Так как у него ещё нет бизнеса — увидит форму онбординга (`OnboardingPage`): название, адрес-slug, часовой пояс определяется автоматически.
3. После создания бизнес автоматически получает тариф `basic`, статус подписки `trialing` и 14 дней триала (`subscription_expires_at`) — see `business.service.ts`.
4. Дальше в админ-панели того же Mini App владелец добавляет услуги (вкладка «Услуги») и расписание (вкладка «Расписание»).
5. Ссылка для его клиентов: `t.me/<bot_username>?startapp=<slug>`.

Изоляция между бизнесами обеспечивается на уровне каждого запроса: все таблицы, кроме `businesses`, содержат `business_id`, и каждый admin-эндпоинт проверяет членство текущего Telegram-пользователя в бизнесе (`BusinessService.assertMember`) до чтения/записи данных.

## Тарифы и оплата

- **Basic** — полностью реализован: услуги, расписание с перерывами и исключениями (выходные/особые часы), календарь доступности, запись, уведомления в боте, отмена/перенос записи владельцем.
- **Pro — оплачивается по-настоящему через Telegram Stars.** Вкладка «Подписка» в админ-панели создаёт инвойс (`SubscriptionService.createUpgradeInvoiceLink`, валюта `XTR`, `subscription_period` = 2592000 сек — фиксированное требование Telegram для звёздных подписок, автопродление раз в 30 дней) и открывает его через `webApp.openInvoice`. Оплата подтверждается вебхуком (`pre_checkout_query` → `answerPreCheckoutQuery`, затем `message:successful_payment` в `BotService`), который обновляет `tariff`/`subscription_status`/`subscription_expires_at` и шлёт владельцу подтверждение. Цена (500 ⭐/мес) — константа `TARIFF_PRICE_STARS` в `subscription.service.ts`, меняется без миграций. Синхронизация с Google Calendar (`GoogleCalendarProvider`) реализована — двусторонняя (читает занятость через `freeBusy.query`, пишет брони через `events.insert`), требует настройки OAuth-клиента в Google Cloud Console, см. «Google Calendar sync» ниже.
- **Enterprise (заготовка)** — `DomainEventsService` пишет все события (включая `subscription.activated`) в outbox-таблицу `domain_events`; `AutomationModule` — место для будущих обработчиков (webhook в CRM, отчёты).

Важно для локального теста платежей: Stars-инвойсы открываются только внутри настоящего Telegram-клиента (`webApp.openInvoice` в браузере вне Telegram — no-op с алертом), и деньги на тестовом боте — настоящие Stars (Telegram не даёт sandbox-режим для ботов через BotFather-токен так же просто, как раньше для карточных платежей) — тестируйте на минимальную сумму или временно снизьте `amount` в `subscription.service.ts`.

## Google Calendar sync (Pro)

Владелец подключает свой Google Calendar на вкладке «Подписка»: `GET /api/calendar-integration/:businessId/google/connect-url` возвращает подписанную ссылку на Google-consent-screen, `webApp.openLink` открывает её в системном браузере (Telegram Mini App не может открыть OAuth-экран внутри своего WebView), Google после согласия редиректит на `GET /calendar-integration/google/callback` — этот роут **не** под `/api`-префиксом и не защищён `TelegramAuthGuard` (аналогично `/bot/webhook`), потому что при чистом редиректе браузера нет `X-Telegram-Init-Data`; вместо этого владелец идентифицируется через подписанный `state`-параметр (`oauth-state.ts`, HMAC на `BOT_TOKEN`, TTL 10 минут). Callback обменивает `code` на `access_token`/`refresh_token` и сохраняет их в `calendar_integrations`, отвечает HTML-страницей с кнопкой «Открыть Telegram» — обратно в Mini App автоматически не попасть (система переходит из Telegram в обычный браузер и не имеет пути назад в ту же WebView-сессию), поэтому владельцу нужно вручную открыть бота и снова нажать кнопку меню.

Настройка (нужен свой Google Cloud аккаунт — сделать может только владелец проекта):

1. [Google Cloud Console](https://console.cloud.google.com/) → создать проект (или выбрать существующий).
2. **APIs & Services → Library** → найти «Google Calendar API» → Enable.
3. **APIs & Services → OAuth consent screen** → тип External (или Internal, если Google Workspace) → заполнить название приложения, email — для теста достаточно добавить себя в тестовые пользователи (пока приложение не прошло верификацию Google, вход разрешён только им).
4. **APIs & Services → Credentials → Create Credentials → OAuth client ID** → тип **Web application** → в «Authorized redirect URIs» добавить ровно тот URL, что будет в `GOOGLE_OAUTH_REDIRECT_URL` (например `https://kbot-server.up.railway.app/calendar-integration/google/callback` — **не** под `/api`, см. `setGlobalPrefix` в `main.ts`).
5. Скопировать Client ID и Client Secret в переменные окружения сервера: `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_OAUTH_REDIRECT_URL`.

Локально тестировать полный OAuth-флоу неудобно: `trycloudflare`-туннели меняют домен при каждом перезапуске, а Google требует точного совпадения redirect URI, прописанного заранее в консоли. Проще всего проверять после деплоя на Railway, где домен постоянный (см. «Деплой» ниже) — до этого момента можно смело оставлять `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET` пустыми, остальной функционал (включая Basic и оплату Pro) от них не зависит.

## Продакшен-готовность

Уже сделано, не только «MVP-заглушки»:
- **Защита от двойного бронирования под нагрузкой** — `pg_advisory_xact_lock` на `business_id` в транзакции создания/переноса записи (`booking.service.ts`), а не только проверка на уровне приложения. Без этого два одновременных запроса на один слот при READ COMMITTED могли оба пройти проверку и создать дубль.
- **Rate limiting** — `@nestjs/throttler`, глобально 120 запросов/60 сек на IP (`app.module.ts`).
- **Security headers** — `helmet()` в `main.ts`.
- **CORS ограничен** — только `WEBAPP_URL`, а не `*`.
- **Health check** — `GET /health` (проверяет и БД), путь исключён из `/api`-префикса и из rate limit — используйте как Railway/любой другой healthcheck.

Ещё не сделано (сознательно, требует внешних аккаунтов/решений, которые не настроить без вас): error-мониторинг (Sentry — нужен DSN), структурированные логи для агрегатора, нагрузочное тестирование, PgBouncer/connection pooling при росте до сотен параллельных подключений к Postgres.
