# Continuous Integration — учебный проект микросервисов

[![Account CI](https://github.com/Bezzdar/continuous-integration/actions/workflows/account.yml/badge.svg)](https://github.com/Bezzdar/continuous-integration/actions/workflows/account.yml)
[![Auth CI](https://github.com/Bezzdar/continuous-integration/actions/workflows/auth.yml/badge.svg)](https://github.com/Bezzdar/continuous-integration/actions/workflows/auth.yml)
[![Transaction CI](https://github.com/Bezzdar/continuous-integration/actions/workflows/transaction.yml/badge.svg)](https://github.com/Bezzdar/continuous-integration/actions/workflows/transaction.yml)
[![Integration CI](https://github.com/Bezzdar/continuous-integration/actions/workflows/integration.yml/badge.svg)](https://github.com/Bezzdar/continuous-integration/actions/workflows/integration.yml)

Реализация практических работ 1–5 по дисциплине «Обеспечение непрерывной интеграции» на локальном Arch Linux. Основа — пособие Ю. Ю. Поповой «Node.js: разработка приложений в микросервисной архитектуре с нуля» и приложенные отчёты предыдущих практик. Система состоит из независимых Account, Auth и Transaction, PostgreSQL, Redis и Kafka в режиме KRaft.

**Проверка 6 декабря 2026 г.:** локальная `make test` завершилась с кодом 0. Unit: Account 7, Auth 4, Transaction 7; E2E, финансовый сценарий и три сценария восстановления также пройдены. Все три Docker-образа собраны. В kind проверены готовность всех Deployment, работа финансового сценария через Service и масштабирование Account до двух реплик. Четыре [запуска GitHub Actions](https://github.com/Bezzdar/continuous-integration/actions) на коммите `bb6d1e7` завершились успешно.

Публичный репозиторий: [Bezzdar/continuous-integration](https://github.com/Bezzdar/continuous-integration).

## Архитектура

```mermaid
flowchart LR
    Client[Клиент] --> Auth[Auth :9001]
    Client --> Transaction[Transaction :9002]
    Auth --> Redis[(Redis)]
    Auth --> Account[Account :9000]
    Transaction --> TransactionDB[(PostgreSQL: transaction)]
    Transaction -- TransactionSaved через outbox --> Kafka[(Kafka KRaft)]
    Kafka --> Account
    Account --> AccountDB[(PostgreSQL: account)]
    Account -- BalanceChanged через outbox --> Kafka
    Kafka --> Transaction
```

Transaction создаёт `PENDING` и запись outbox в одной транзакции. Account получает `TransactionSaved`, блокирует строки пользователей в порядке UUID, меняет балансы атомарно и отправляет `BalanceChanged` через свою outbox. Таблицы inbox и уникальный `operationId` защищают от повторной доставки. Клиент проверяет итог через `GET`: `COMPLETED` или `FAILED`. Суммы — целые копейки в PostgreSQL `bigint`, в JSON — строки. Написание `WITHDRAWL` сохранено для совместимости.

## Состав и версии

- Node.js 22 в контейнерах, TypeScript 5.9, NestJS 11.2, TypeORM 0.3.31;
- PostgreSQL 17.6, Redis 7.4.5, Kafka 4.1.2 KRaft, Kafka UI 0.7.2;
- bcrypt, JWT с отдельными access/refresh ключами, одноразовый refresh `jti` в Redis;
- Docker Compose, kind/Kubernetes, Jest и Node Test Runner, GitHub Actions.

Каждый сервис имеет собственные `package.json`, `package-lock.json`, тесты, `Dockerfile` и сборку. SQL-миграции применяются при старте под блокировкой PostgreSQL и учитываются в `schema_migrations`. Dockerfile используют два этапа и пользователя `node`.

## Структура

```text
account/                 Account API, обработчик Kafka, миграция, тесты
auth/                    Регистрация, JWT, Redis, тесты
transaction/             Финансовое API, Saga, миграция, тесты
infrastructure/postgres/ Скрипт создания второй базы
infrastructure/kubernetes/ Манифесты локального кластера
scripts/                 E2E, интеграция, recovery и демонстрация
.github/workflows/       Четыре независимых CI workflow
compose.yaml, Makefile, .env.example
```

## Подготовка и запуск

Нужны Docker Engine с работающим daemon, Compose, Node.js 22+ и npm. Для Kubernetes также потребуются `kind` и `kubectl`.

### Демонстрация с Windows-ноутбука

Установите Git for Windows, Node.js LTS и Docker Desktop с Linux containers. Запустите Docker Desktop и дождитесь сообщения о готовности. Откройте **PowerShell** в папке, где хотите хранить проект, и выполните команды по очереди:

```powershell
git clone https://github.com/Bezzdar/continuous-integration.git
cd continuous-integration
Copy-Item .env.example .env
npm.cmd ci --prefix transaction
docker compose up --build --wait -d
docker compose ps
node scripts/integration.mjs
```

При повторном показе первые четыре команды уже не нужны: откройте PowerShell в `continuous-integration` и выполните `docker compose up --wait -d`, затем `node scripts/integration.mjs`. Скрипт создаёт новых тестовых пользователей при каждом запуске. Успешный вывод содержит `PASS registration`, `PASS login`, `PASS deposit`, `PASS withdrawal`, `PASS transfer` и `PASS final balances: Alice 210, Bob 220`. В конце можно остановить контейнеры командой `docker compose down`; данные при этом сохраняются. Команды `make` и локальный kind-кластер с Arch Linux для такого показа не нужны. PostgreSQL доступен сервисам внутри Docker и не занимает порт `5432` ноутбука.

Для объяснения кода откройте три Swagger-страницы и Kafka UI по адресам ниже. Для подтверждения тестирования покажите четыре зелёных GitHub Actions workflow и их логи в браузере.

### Запуск на Linux

```sh
make setup       # создаёт локальный .env и устанавливает зависимости из lock-файлов
make up          # собирает и запускает систему, ждёт healthcheck
make status     # состояние контейнеров
make logs       # журналы
make down       # остановка без удаления данных
```

Локальный `.env` не публикуется. Его значения предназначены только для демонстрации; для собственной установки задайте уникальные `POSTGRES_PASSWORD`, `INTERNAL_API_KEY`, `JWT_ACCESS_SECRET` и `JWT_REFRESH_SECRET` **до первого запуска**. PostgreSQL, Redis и Kafka используют именованные тома; `make down` их сохраняет.

Swagger: [Account](http://localhost:9000/docs), [Auth](http://localhost:9001/docs), [Transaction](http://localhost:9002/docs). [Kafka UI](http://localhost:29093). Все порты опубликованы только на `127.0.0.1`.

## API

| Сервис | Маршруты |
|---|---|
| Account | `POST/GET /api/users`, `GET/PATCH/DELETE /api/users/:id` |
| Auth | `POST /api/auth/register`, `/login`, `/refresh`; `GET /api/auth/me` |
| Transaction | `POST/GET /api/transaction`, `GET /api/transaction/:id` |

Для Account и Transaction нужен заголовок `x-internal-api-key`. `POST /api/transaction` принимает `userId`, `operationId`, `type`, `amount` и для перевода `recipientId`. `GET /api/transaction` поддерживает `userId`, `status`, `type`, `limit`, `offset`. API Auth выдаёт JWT access и refresh; повторно использованный refresh-токен отклоняется.

## Тесты и демонстрация

```sh
make test-account
make test-auth
make test-transaction
make test-integration
make test
make demo
```

Тесты запускают реальную инфраструктуру. `make demo` регистрирует двух новых пользователей и показывает вход, обновление токена, пополнение, списание, перевод и итоговые остатки. Интеграционный тест также проверяет недостаточность средств, повторный запрос, HTTP 409, повторную доставку Kafka-события, конкурентные операции и фильтрацию. Recovery-тест временно останавливает **только контейнеры этого проекта**: Kafka, Account и Transaction. `make test` и отдельные `make test-*` создают собственный временный Compose project с отдельными томами PostgreSQL, Redis и Kafka. Если основная копия запущена, они временно останавливают только её, после тестов удаляют тестовые тома и возвращают основной стенд. Тестовые пользователи имеют уникальные адреса `example.test`. GitHub Actions запускают тесты в отдельном runner.

### Дополнительные интеграционные тесты Auth

`make test-integration` включает семь независимых HTTP-тестов из `scripts/integration-auth.mjs` и два сценария отказа из `scripts/integration-auth-recovery.mjs`. Используются настоящие Account, Auth, PostgreSQL и Redis, без моков. Проверяются хеширование и сохранение пароля, уникальность email, DTO, вход, атомарная ротация refresh-токена, JWT и внутренний API-ключ. При остановке Account или Redis ожидается HTTP 503; после восстановления регистрация должна работать. Старые финансовые и recovery-сценарии сохранены.

Для запуска только HTTP-проверок на уже запущенном стенде (Node.js 22, из корня проекта):

```sh
node --env-file=.env --test scripts/integration-auth.mjs
```

Для диагностики регистрации:

```sh
docker compose ps -a
docker compose logs --tail=100 auth account redis postgres
docker compose up -d --build --wait auth
```

HTTP 400 означает ошибку DTO, 409 — занятый email, 503 — недоступную зависимость. Проверка Redis до создания пользователя снижает риск частичной регистрации, но не делает PostgreSQL и Redis единой атомарной транзакцией: если Redis откажет после INSERT, следует восстановить Redis и выполнить вход с ранее заданным паролем. При HTTP 500 нужны логи, а не удаление томов.

Новые проверки требуют фактического запуска в Docker Compose; исторические результаты от 6 декабря выше относятся к исходной версии проекта.

## Показ преподавателю

1. Выполните `make up && make status`. Покажите семь запущенных контейнеров и адреса Swagger трёх API. Откройте Kafka UI и два топика: `TransactionSaved`, `BalanceChanged`.
2. Выполните `make demo`. В логе видны регистрация, вход, refresh, пополнение, списание, перевод, проверка недостаточности средств, HTTP 409 при конфликте `operationId`, повтор Kafka-события и конкурентные операции. Итоговые балансы: 210 и 220 копеек. `WITHDRAWL` написано так по контракту прежней работы.
3. Покажите [Account CI](https://github.com/Bezzdar/continuous-integration/actions/runs/47646768496), [Auth CI](https://github.com/Bezzdar/continuous-integration/actions/runs/47646768458), [Transaction CI](https://github.com/Bezzdar/continuous-integration/actions/runs/47646768519) и [Integration CI](https://github.com/Bezzdar/continuous-integration/actions/runs/47646768387). В каждом откройте шаг тестирования: видны имена и количество тестов. У трёх сервисных запусков покажите артефакты покрытия.
4. Если нужно показать тесты локально, выполните `make test`. Команда временно останавливает основной Compose стенд, запускает отдельные тестовые тома и возвращает основной стенд после проверки. Recovery-набор действительно останавливает Kafka и Account и перезапускает Transaction.
5. Для Kubernetes выполните `kubectl -n continuous-integration get deployments,pods,svc,pvc`: в проверенном kind-кластере Account имеет `2/2`, остальные Deployment — `1/1`. Кластер создан на этом компьютере; на другом его нужно создать и загрузить образы заново.

Порядок объяснения финансовой операции: Transaction сохраняет `PENDING` и outbox, Kafka доставляет `TransactionSaved`, Account атомарно меняет балансы и отправляет `BalanceChanged`, Transaction обновляет статус. Inbox и `operationId` защищают от дублей.

## GitHub Actions и публикация

[account.yml](.github/workflows/account.yml), [auth.yml](.github/workflows/auth.yml) и [transaction.yml](.github/workflows/transaction.yml) выполняют `npm ci`, форматирование, линтинг, TypeScript, сборку, unit с покрытием и E2E; [integration.yml](.github/workflows/integration.yml) запускает финансовый и recovery-тесты на PostgreSQL, Redis и Kafka. Все workflow срабатывают на push, pull request и `workflow_dispatch`. Названия и количество тестов видны в логах; JSON-отчёты и покрытие публикуются как артефакты.

## Kubernetes

Манифесты находятся в [infrastructure/kubernetes/all.yaml](infrastructure/kubernetes/all.yaml). Проверены семь Deployment, PVC и probes. Account масштабировался до двух готовых реплик; полный финансовый сценарий прошёл через Service с двумя репликами. Для нового локального кластера:

```sh
kind create cluster --name ci-lab
for service in account auth transaction; do
  docker build -t "ci-${service}:local" "./${service}"
  kind load docker-image "ci-${service}:local" --name ci-lab
done
kubectl apply -f infrastructure/kubernetes/all.yaml
kubectl -n continuous-integration get deployments,pods,svc,pvc
```

### Восстановление и проверки готовности

Долгоживущие сервисы Compose используют `restart: unless-stopped`; `kafka-init` остаётся одноразовым. Auth и Account сохраняют `/health` для liveness и используют `/ready` в Compose healthcheck. Account проверяет PostgreSQL (`SELECT 1`), Auth проверяет Redis и готовность Account. Transaction сохраняет прежнюю проверку. Это не проверка полной готовности Kafka или всех бизнес-операций.
