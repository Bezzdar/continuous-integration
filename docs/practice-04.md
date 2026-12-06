# Практическая работа № 4 — Transaction, Kafka и Saga

**Цель:** реализовать финансовые операции через события `TransactionSaved` и `BalanceChanged`.

## Выполнено

Transaction на порту 9002 сохраняет операцию `PENDING` и outbox в одной транзакции. Account фиксирует входящее событие в inbox, блокирует необходимые балансы, выполняет изменение и сохраняет ответное событие. Transaction переводит состояние в `COMPLETED` или `FAILED`. Суммы — строки в API и `bigint` в PostgreSQL. `operationId` — UUID и ключ идемпотентности; повтор с иными параметрами возвращает 409. `WITHDRAWL` сохранено как в предыдущей работе.

## Выполненные команды и результаты

- `npm test --prefix transaction` — 7 passed, 0 failed; проверены идентичность запроса и границы `bigint`.
- `node scripts/integration.mjs` — 1 набор passed, 0 failed. Проверены DEPOSIT, WITHDRAWL, TRANSFER, недостаточность средств, повтор запроса, HTTP 409, повторная отправка Kafka-события, восемь конкурентных пополнений, пять конкурентных переводов, фильтрация и пагинация. Итоговые балансы: 210 и 220 копеек.
- `node scripts/recovery.mjs` — 1 набор passed, 0 failed; Kafka outage, Account outage и перезапуск Transaction с неопубликованным outbox. Итоговый баланс восстановительного пользователя — 30 копеек.
- `make test` — код 0, общий локальный прогон.
- [GitHub Actions Transaction, запуск 47646138104](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138104) — `success`; 7 unit и финансовый E2E `pass 1`, `fail 0`, загружен артефакт покрытия.
- [GitHub Actions Integration, запуск 47646138114](https://github.com/Bezzdar/continuous-integration/actions/runs/47646138114) — `success`; финансовый и recovery-наборы прошли на PostgreSQL, Redis и Kafka.

## Скриншоты

1. Swagger Transaction и DTO операции.
2. Таблицы `operations`, `transaction_outbox`, `transaction_inbox`, `balance_operation`, `account_outbox`, `account_inbox`.
3. Kafka UI с парой событий одного `operationId`.
4. HTTP 201/PENDING и последующий COMPLETED или FAILED.
5. Повторный запрос, HTTP 409 и неизменный баланс.
6. Логи интеграционного и recovery-наборов с `pass 1`, `fail 0`.
7. Логи и артефакт успешных запусков Transaction и Integration в GitHub Actions.
