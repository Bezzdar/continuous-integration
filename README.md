# Continuous Integration — Account, Auth и Transaction

Учебный проект по дисциплине «Обеспечение непрерывной интеграции» на основе глав 1–5 пособия Ю. Ю. Поповой и отчёта по практике № 4. **Текущий статус:** код находится в разработке; интеграционные проверки и GitHub Actions ещё не запускались.

## Архитектура

```mermaid
flowchart LR
 Client --> Auth
 Auth --> Redis
 Auth --> Account
 Client --> Transaction
 Transaction --> PGt[(PostgreSQL Transaction)]
 Transaction --> Kafka
 Kafka --> Account
 Account --> PGa[(PostgreSQL Account)]
 Account --> Kafka
 Kafka --> Transaction
```

Суммы хранятся как `bigint` в копейках и передаются строкой. Transaction сохраняет `PENDING` и `TransactionSaved` в одной транзакции. Account обрабатывает событие с блокировкой строк балансов и сохраняет `BalanceChanged` через outbox. Повторную доставку отсекает inbox и уникальный `operationId`. Статусы: `PENDING`, `COMPLETED`, `FAILED`; типы: `DEPOSIT`, `WITHDRAWL`, `TRANSFER`.

## Запуск

Требуются Docker Engine, Compose, Node.js 22+ и npm. Подготовка Arch Linux описана в [docs/setup-arch.md](docs/setup-arch.md). Выполнить `make setup`, затем `make up`. Проверить `make status` и `make logs`. Остановить без удаления томов: `make down`.

Swagger: [Account](http://localhost:9000/docs), [Auth](http://localhost:9001/docs), [Transaction](http://localhost:9002/docs). [Kafka UI](http://localhost:29093).

`make test-account`, `make test-auth`, `make test-transaction` запускают тесты отдельных сервисов. `make test-integration` проверяет API запущенной системы; `make demo` запускает тот же сценарий с выводом результатов. Полный набор: `make test`.

## API

| Сервис | Маршруты |
|---|---|
| Account | `POST/GET /api/users`, `GET/PATCH/DELETE /api/users/:id` |
| Auth | `POST /api/auth/register`, `/login`, `/refresh`; `GET /api/auth/me` |
| Transaction | `POST/GET /api/transaction`, `GET /api/transaction/:id` |

Для финансового API нужен заголовок `x-internal-api-key`. Первоначальный ответ `POST` означает сохранение операции; конечный статус нужно получать через `GET`.

## GitHub Actions

Отдельные workflow лежат в `.github/workflows`. Инструкция по публикации и просмотру логов — [docs/github.md](docs/github.md). Бейджи добавляются после публикации, когда будет известно имя владельца репозитория и появятся реальные запуски.

## Практические работы

Текущий план и ограничения — [docs/plan.md](docs/plan.md). Отчёты и результаты проверок должны фиксироваться после фактического запуска.
