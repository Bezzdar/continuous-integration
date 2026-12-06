# Журнал фактических проверок

Дата: 2026-12-06. Проверки выполнены в каталоге проекта на Arch Linux.

| Проверка | Команда | Фактический результат |
|---|---|---|
| Форматирование, ESLint, TypeScript, сборка | `npm run format:check`, `lint`, `typecheck`, `build` в каждом сервисе | Код выхода 0 для Account, Auth и Transaction |
| Unit | `npm test --prefix account/auth/transaction` | Account: 7/7; Auth: 4/4; Transaction: 7/7 |
| CI-отчёты и покрытие | `npm run test:ci --prefix ...` для каждого сервиса | Код выхода 0, созданы `coverage/test-results.json` и отчёты покрытия |
| Account E2E | `npm run test:e2e --prefix account` | 1 набор, 1 passed, 0 failed; CRUD и уникальный email |
| Auth E2E | `npm run test:e2e --prefix auth` | 1 набор, 1 passed, 0 failed; регистрация, вход, JWT, refresh, повтор refresh, защищённый маршрут |
| Финансовая интеграция | `node scripts/integration.mjs` | 1 набор, 1 passed, 0 failed; DEPOSIT, WITHDRAWL, TRANSFER, недостаточность средств, HTTP 409, повтор Kafka, конкуренция, фильтрация; балансы 210 и 220 копеек |
| Восстановление | `node scripts/recovery.mjs` | 1 набор, 1 passed, 0 failed; остановка Kafka и Account, перезапуск Transaction с outbox; итоговый баланс 30 копеек |
| Полная локальная команда | `make test` | Код выхода 0; все группы тестов выполнены последовательно на свежих тестовых томах. Тома удалены, основная копия возвращена в healthy |
| Отдельная команда с уникальным Compose project | `make test-account` | Код выхода 0; временный проект с уникальным именем удалён вместе с томами, основной стенд восстановлен и healthy |
| Демонстрация | `make demo` | Код выхода 0, напечатаны основные операции и итоговые остатки |
| Docker Compose | `make up`, `docker compose ps` | Все семь сервисов работают; PostgreSQL, Redis, Kafka и три API healthy |
| Docker-образы | `docker compose up --build --wait -d` | Образы Account, Auth и Transaction успешно собраны |
| Kubernetes | `kind create cluster --name ci-lab`, `kubectl apply -f infrastructure/kubernetes/all.yaml` | Семь Deployment готовы; PVC Bound; Account 2/2 при масштабировании |
| Сценарий в Kubernetes | `kubectl port-forward` для трёх API, затем `scripts/integration.mjs` | Код выхода 0, балансы 210 и 220; повторный Kafka event пропущен только в этом прогоне, поскольку Kafka не опубликована наружу |

## GitHub Actions

Публичный репозиторий: [Bezzdar/continuous-integration](https://github.com/Bezzdar/continuous-integration). Push коммита `0bfcc74` автоматически запустил четыре workflow 6 декабря 2026 г.; все завершились с `success`:

| Workflow | Запуск | Логи и результат |
|---|---|---|
| Account | [47646138157](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138157) | 7 unit passed; E2E `pass 1`, `fail 0`, пять сценариев CRUD; артефакт `account-coverage` |
| Auth | [47646138128](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138128) | 4 unit passed; E2E `pass 1`, `fail 0`, регистрация, login, refresh и защищённый маршрут; артефакт `auth-coverage` |
| Transaction | [47646138104](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138104) | 7 unit passed; финансовый E2E `pass 1`, `fail 0`, повторы, HTTP 409, конкуренция; артефакт `transaction-coverage` |
| Integration | [47646138114](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138114) | Финансовый и recovery-наборы: каждый `pass 1`, `fail 0`; в логах подтверждены остановка Kafka и Account и повторная публикация outbox после рестарта Transaction |

Названия сценариев и количество тестов видны в логах соответствующих шагов. В сервисных workflow успешно прошли `npm ci`, форматирование, линтинг, TypeScript, сборка, unit и E2E.

`npm audit --omit=dev --prefix account` после обновления NestJS/TypeORM показал 3 moderate, 0 high и 0 critical. Все три связаны с транзитивным `glob` в TypeORM 0.3.31; автоматическое исправление требует перехода на TypeORM 1.x. Полный аудит с dev-зависимостями показывает 26 moderate. Эти предупреждения не скрыты из CI-логов установки.
