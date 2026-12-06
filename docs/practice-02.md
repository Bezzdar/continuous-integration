# Практическая работа № 2 — Auth

**Цель:** вынести регистрацию и аутентификацию в отдельный сервис.

## Выполнено

Auth работает на порту 9001 и обращается к Account по HTTP с внутренним ключом. Пароль хешируется bcrypt до сохранения в Account. Access и refresh представлены JWT с разными ключами; access действует 15 минут, refresh — 7 дней. Redis хранит одноразовый идентификатор `jti`, который атомарно удаляется при refresh через `GETDEL`. Маршрут `/api/auth/me` требует Bearer access. Swagger доступен на `/docs`.

## Выполненные команды и результаты

- `npm run format:check --prefix auth`, `npm run lint --prefix auth`, `npm run typecheck --prefix auth`, `npm run build --prefix auth` — код 0.
- `npm test --prefix auth` — 4 passed, 0 failed; проверены хеширование, неверный пароль и использованный refresh.
- `npm run test:e2e --prefix auth` — 1 набор passed, 0 failed; регистрация, вход, refresh, отклонение access вместо refresh, повтор refresh и защищённый маршрут.
- [GitHub Actions Auth, запуск 47646138128](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138128) — `success`; 4 unit и E2E `pass 1`, `fail 0`, загружен артефакт покрытия.

## Скриншоты

1. Swagger Auth с маршрутами и DTO.
2. Регистрация и вход с замаскированными токенами.
3. Успешный refresh и HTTP 401 при повторе.
4. Unit/E2E-лог с числом проверок.
5. Лог и артефакт успешного запуска Auth в GitHub Actions.
