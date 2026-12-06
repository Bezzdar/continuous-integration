# Практическая работа № 5 — Docker и Kubernetes

**Цель:** воспроизводимый локальный запуск и развёртывание микросервисов.

## Выполнено

У каждого сервиса многоступенчатый Dockerfile и непривилегированный пользователь `node`. Compose запускает семь постоянных компонентов и одноразовый `kafka-init`, проверяет готовность, применяет миграции и использует постоянные тома PostgreSQL, Redis и Kafka. Kubernetes-манифест содержит Namespace, ConfigMap, Secret, Deployment, Service, PVC, readiness и liveness probes. Для PostgreSQL, Redis и Kafka выбрана стратегия `Recreate`, чтобы не запускать два экземпляра с одним томом.

## Выполненные команды и результаты

- `make up` — код 0; все семь сервисов запущены. API, PostgreSQL, Redis и Kafka healthy.
- `docker compose config --quiet` — код 0.
- `docker compose up --build --wait -d` — три образа успешно собраны.
- `kind create cluster --name ci-lab` — кластер создан.
- `kubectl apply -f infrastructure/kubernetes/all.yaml` — ресурсы созданы.
- `kubectl -n continuous-integration get deployments,pods,svc,pvc` — семь Deployment готовы, три PVC Bound.
- `kubectl -n continuous-integration scale deploy/account --replicas=2` — Account 2/2; полный финансовый сценарий через port-forward прошёл с балансами 210 и 220 копеек.
- [Четыре GitHub Actions workflow](https://github.com/Bezzdar/continuous-integration/actions) — первые автоматические запуски после push завершились успешно; Docker-образы были собраны внутри CI для E2E и интеграции.

При первом развёртывании Kafka не могла получить доступ к KRaft-контроллеру через Service до readiness. Исправлено указанием `localhost:9093` внутри Kafka Pod. Попытка перенести официальные многоархитектурные образы в kind через `kind load` завершилась ошибкой отсутствующего digest; Kubernetes скачал их из реестра, после чего они запустились.

## Скриншоты

1. Три Docker-образа и `docker compose ps`.
2. Состояние томов и healthcheck.
3. `kubectl get deployments,pods,svc,pvc` с готовыми ресурсами.
4. Масштабирование Account 2/2.
5. Лог финансового сценария через Kubernetes Service.
6. Четыре зелёных workflow в GitHub Actions и лог сборки Docker-образов.
