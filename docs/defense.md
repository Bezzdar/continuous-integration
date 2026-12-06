# Сценарий защиты перед преподавателем

1. Показать репозиторий, пять документов практик и историю содержательных коммитов. Объяснить отличие локального проекта от старого HOME-LAB-02.
2. Выполнить `make up` и `make status`. Показать healthy для API, PostgreSQL, Redis и Kafka. Открыть Swagger `http://localhost:9000/docs`, `:9001/docs`, `:9002/docs` и Kafka UI `:29093`.
3. Выполнить `make demo`. Пояснить, что POST финансового запроса возвращает `PENDING`, затем GET получает итог. Показывать результаты регистрации, входа, пополнения, списания, перевода и балансы 210/220 копеек.
4. В Kafka UI найти `TransactionSaved` и `BalanceChanged` одного `transactionId`. Объяснить локальные транзакции, outbox, inbox и at-least-once delivery.
5. В логах интеграции показать повторный `operationId`, HTTP 409, повторную доставку события, конкурентные операции и отказ при нехватке средств.
6. Выполнить `make test`: отдельно указать 7 unit Account, 4 unit Auth и 7 unit Transaction, E2E и recovery-наборы. Не выдавать число тестов Node Test Runner (`tests 1`) за число внутренних финансовых сценариев.
7. Выполнить `kubectl -n continuous-integration get deployments,pods,svc,pvc`; показать Account `2/2` и успешный сценарий через Service.
8. Открыть [публичный репозиторий](https://github.com/Bezzdar/continuous-integration), четыре успешных GitHub Actions workflow, реальные логи с именами и числом тестов и артефакты покрытия. Прямые ссылки находятся в [журнале проверок](verification.md).

Для отчёта делайте собственные скриншоты текущего запуска и скрывайте токены, пароли и локальные персональные данные.
