# Локальный Kubernetes

Манифесты подготовлены, но до установки Docker, kind и kubectl не проверены. В них используются локальные демонстрационные значения Secret. Перед любой публикацией вне локального кластера замените их.

```sh
kind create cluster --name ci-lab
for service in account auth transaction; do docker build -t ci-$service:local ./$service; kind load docker-image ci-$service:local --name ci-lab; done
kubectl apply -f infrastructure/kubernetes/all.yaml
kubectl -n continuous-integration rollout status deploy/postgres
kubectl -n continuous-integration rollout status deploy/kafka
kubectl -n continuous-integration rollout status deploy/account
kubectl -n continuous-integration rollout status deploy/auth
kubectl -n continuous-integration rollout status deploy/transaction
kubectl -n continuous-integration get pods,svc,pvc
kubectl -n continuous-integration scale deploy/account --replicas=2
kubectl -n continuous-integration rollout status deploy/account
kubectl -n continuous-integration get pods -l app=account
```

Для доступа: `kubectl -n continuous-integration port-forward svc/account 9000:9000` и аналогично для Auth, Transaction и Kafka UI. Миграции выполняются в контейнерах Account и Transaction при запуске. Масштабирование Account требует проверки, что два Kafka consumer в одной группе и два publisher не публикуют одну запись одновременно; текущий outbox publisher не имеет распределённой блокировки. До исправления этого ограничения не следует масштабировать сервис в рабочей среде.
