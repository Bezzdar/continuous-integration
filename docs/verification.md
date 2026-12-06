# Журнал проверок

Дата: 2026-12-06. На локальной системе выполнены `npm ci` для Account, Auth и Transaction; `npm run typecheck`, `npm run lint`, `npm run build` для всех трёх сервисов. Эти команды завершились с кодом 0 после исправления замечаний линтера. `npm test --prefix account` прошёл после добавления правил баланса: 2 suites, 7 tests. `npm test --prefix auth` прошёл: 4 теста; `npm test --prefix transaction` прошёл: 7 тестов. Итого 18 локальных unit-тестов. Скрипты `scripts/*.mjs` проверены командой `node --check`; Compose и Kubernetes YAML разобраны PyYAML (1 и 21 документ соответственно).

**Не выполнялись:** Docker build, Compose, E2E, интеграционные и recovery-тесты, Kubernetes и GitHub Actions. Причина на момент первоначальной проверки: Docker, Compose, kubectl и kind отсутствовали. После полного обновления Arch пакеты установлены, но Docker daemon не запустился из-за несовпадения работающего и установленного ядер; требуется перезагрузка. `docker compose config --quiet` выполнена успешно.

После обновления NestJS до 11.2.12, Swagger до 11.4.8 и TypeORM до 0.3.31 команда `npm audit --omit=dev --prefix account` показывает 3 moderate, 0 high и 0 critical. Оставшиеся предупреждения связаны с транзитивным `glob` TypeORM; автоматическое исправление требует перехода на TypeORM 1.x и должно проверяться отдельно.
