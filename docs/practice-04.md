# Практическая работа — Transaction, Kafka и Saga

## Выполнено

Подготовлены Transaction API, outbox/inbox, обработчик баланса Account и Kafka-события. Интеграция пока не проверена.

## Проверки

Команды: `npm run typecheck --prefix transaction; npm run build --prefix transaction`. Успешный запуск по отдельным командам фиксируется в журнале разработки; для отчёта требуются собственные скриншоты текущего запуска. Непроверенные команды нельзя указывать как выполненные.

## Скриншоты для отчёта по ОС ТУСУР 01-2021

- Kafka UI: TransactionSaved и BalanceChanged.
- PENDING→COMPLETED.
- перевод.
- отказ.
- логи теста.

## Ограничения

Результаты Docker/Kubernetes и GitHub Actions добавляются только после фактического запуска.
