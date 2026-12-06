# Практическая работа № 3 — взаимодействие Account и Auth

**Цель:** связать сервисы через HTTP и использовать Redis в авторизации.

## Выполнено

Auth не обращается к базе Account напрямую. Он вызывает Account с `x-internal-api-key`; PostgreSQL хранит пользователя, Redis — одноразовый refresh `jti`. При неверном пароле и неизвестном пользователе наружу возвращается HTTP 401. После перезапуска Auth данные пользователя остаются в Account; refresh, уже потреблённый Redis, не принимается повторно.

## Выполненные команды и результаты

- `docker compose ps account auth redis postgres` — сервисы запущены, все имеют healthy.
- `npm run test:e2e --prefix auth` — регистрация, вход, refresh, защищённое чтение и проверки отказов: 1 набор passed, 0 failed.
- `node scripts/integration.mjs` — реальные регистрация, вход и получение профиля прошли перед финансовыми сценариями.
- [GitHub Actions Integration, запуск 47646138114](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138114) — `success`; регистрация, вход, refresh и защищённый маршрут видны в логах интеграции.

## Скриншоты

1. Диаграмма связи Auth → Account → PostgreSQL и Auth → Redis.
2. Ответы регистрации, входа и защищённого `/me` без публикации токенов.
3. Состояние четырёх контейнеров и лог E2E.
4. Лог интеграционного workflow с проверками Account/Auth.
