# Практическая работа № 1 — Account

**Цель:** создать самостоятельный сервис учётных записей с PostgreSQL, миграцией, DTO, CRUD и Swagger.

## Выполнено

Сервис работает на порту 9000. Данные пользователей и остатки хранятся в PostgreSQL. `migrations/001_initial.sql` создаёт `users`, таблицы для финансовых событий и индексы; `schema_migrations` фиксирует применение. Создание, список, чтение, изменение и удаление доступны через `/api/users`; внутренний ключ защищает маршруты, а ответы не содержат хеш пароля. Swagger доступен на `/docs`. Реализация использует TypeORM DataSource с явными SQL-запросами, чтобы блокировки и атомарность финансовых операций были видны при защите.

## Выполненные команды и результаты

- `npm run format:check --prefix account`, `npm run lint --prefix account`, `npm run typecheck --prefix account`, `npm run build --prefix account` — код 0.
- `npm test --prefix account` — 7 passed, 0 failed.
- `npm run test:e2e --prefix account` — 1 набор passed, 0 failed; CRUD и конфликт email подтверждены на реальном PostgreSQL.
- `docker compose ps account postgres` — оба контейнера работают, API и база healthy.
- [GitHub Actions Account, запуск 47646138157](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138157) — `success`; 7 unit и E2E `pass 1`, `fail 0`, загружен артефакт покрытия.

## Скриншоты для отчёта по ОС ТУСУР 01-2021

1. Структура `account/` и миграция.
2. Swagger Account с маршрутом создания и схемой DTO.
3. Запросы создания, изменения и чтения пользователя без хеша в ответе.
4. Вывод `npm test` и E2E с числом пройденных проверок.
5. Состояние контейнеров Account и PostgreSQL.
6. Лог и артефакт успешного запуска Account в GitHub Actions.
