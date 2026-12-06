# Развёртывание в локальном Kubernetes

Проверено 6 декабря 2026 г. на kind 0.33.0 и Kubernetes 1.37.0. Манифесты описывают Namespace, ConfigMap, локальный демонстрационный Secret, PVC, Deployment и Service для всех компонентов. PostgreSQL, Redis и Kafka используют `Recreate`, чтобы обновление не запускало два процесса с одним томом. KRaft-контроллер Kafka обращается к `localhost:9093` внутри Pod.

```sh
kind create cluster --name ci-lab
for service in account auth transaction; do
  docker build -t "ci-${service}:local" "./${service}"
  kind load docker-image "ci-${service}:local" --name ci-lab
done
kubectl apply -f infrastructure/kubernetes/all.yaml
kubectl -n continuous-integration rollout status deploy/postgres
kubectl -n continuous-integration rollout status deploy/redis
kubectl -n continuous-integration rollout status deploy/kafka
kubectl -n continuous-integration rollout status deploy/account
kubectl -n continuous-integration rollout status deploy/auth
kubectl -n continuous-integration rollout status deploy/transaction
kubectl -n continuous-integration get deployments,pods,svc,pvc
```

Инфраструктурные образы kind скачивает напрямую из реестра. Локальная попытка `kind load docker-image` для официальных многоархитектурных образов завершилась ошибкой отсутствующего digest; на работоспособность развёртывания это не повлияло.

Проверка масштабирования:

```sh
kubectl -n continuous-integration scale deploy/account --replicas=2
kubectl -n continuous-integration rollout status deploy/account
kubectl -n continuous-integration get pods -l app=account
```

Локально получено `account 2/2`, остальные шесть Deployment — `1/1`. Для доступа к Swagger и API запустите в отдельных терминалах `kubectl -n continuous-integration port-forward svc/account 9100:9000`, аналогично `auth 9101:9001`, `transaction 9102:9002`, `kafka-ui 29094:8080`. Для полного финансового теста в Kubernetes использованы переменные `ACCOUNT_PORT=9100 AUTH_PORT=9101 TRANSACTION_PORT=9102 INTERNAL_API_KEY=<локальный-ключ> SKIP_KAFKA_DUPLICATE=1 node scripts/integration.mjs`. Проверка прямой повторной отправки события Kafka проведена в Compose, где брокер доступен на `localhost:29092`.

В манифесте находится только демонстрационный Secret. Для реального кластера создайте собственный Secret вне Git и замените демонстрационные значения. PVC сохраняют данные после перезапуска Pod. Локальный кластер удалить командой `kind delete cluster --name ci-lab` только после защиты, если сохранение данных больше не требуется.
