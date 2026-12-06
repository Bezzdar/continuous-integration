# Публикация на GitHub и запуск GitHub Actions

Репозиторий уже опубликован: [Bezzdar/continuous-integration](https://github.com/Bezzdar/continuous-integration). Ниже — воспроизводимая инструкция для нового репозитория и порядок проверки GitHub Actions. Первый push запустил все четыре workflow; их результаты и прямые ссылки записаны в [журнале проверок](verification.md).

## 1. Проверка перед публикацией

```sh
cd '/home/gleb/Документы/2 Areas/Education/Studies/ONI/continuous-integration'
git status --short
git log --oneline -5
git ls-files | rg '(^|/)(\.env|.*\.pem|.*\.key|.*\.sqlite|.*\.db)$' || true
git log -p --all | rg -i 'ghp_|github_pat_|BEGIN PRIVATE KEY' || true
```

Первые две команды должны показать чистый каталог и историю. Последние две не должны находить реальные секреты или базы. `.env.example` содержит только демонстрационные значения; `.env` исключён из Git. Если обнаружен **реальный** секрет в истории, не публикуйте репозиторий: удалите его из истории и смените ключ. Не копируйте токены в README, issue или скриншоты.

## 2. Авторизация и создание публичного репозитория на новом аккаунте

```sh
gh auth login
# Выберите GitHub.com → HTTPS → Login with a web browser
gh auth status
gh repo create continuous-integration --public --source=. --remote=origin --push
gh repo view --web
```

Если имя уже занято, укажите другое. При наличии `origin` вместо `gh repo create` создайте пустой публичный репозиторий в веб-интерфейсе, затем выполните `git remote add origin https://github.com/ВАШ_ЛОГИН/continuous-integration.git` и `git push -u origin main`. Не создавайте README на GitHub при таком способе, чтобы избежать лишнего merge.

## 3. Как появляются workflow

Файлы `.github/workflows/account.yml`, `auth.yml`, `transaction.yml`, `integration.yml` уже находятся в Git. GitHub распознаёт их после `git push`; добавлять workflow вручную через веб-редактор не требуется. Они запускаются при `push`, `pull_request` и вручную через `workflow_dispatch`.

Откройте вкладку **Actions**. Если GitHub предлагает включить Actions для нового репозитория, включите. Выберите каждый workflow и нажмите **Run workflow → main → Run workflow** или отправьте ещё один commit. Проверяйте все четыре запуска отдельно. На первом запуске образы Kafka и PostgreSQL могут загружаться несколько минут.

## 4. Проверка логов и отчётов

```sh
gh run list --limit 10
gh run view RUN_ID --log-failed
```

В логах сервисных workflow должны быть шаги `npm ci`, форматирование, линтинг, TypeScript, сборка, Jest unit и E2E. Jest пишет названия и количество `passed/failed`; Node Test Runner — имена интеграционного и recovery-наборов, `pass` и `fail`. Шаг при ошибке завершает job неуспешно. В **Artifacts** доступны `*-coverage` с `test-results.json` и отчётом покрытия. Интеграционный workflow запускает реальную PostgreSQL, Redis и Kafka в Docker Compose и проверяет восстановление. Если job красный, откройте упавший шаг, исправьте код локально, повторите `make test` и отправьте новый commit.

## 5. Бейджи после первого успешного запуска

Узнайте точное имя владельца через `gh repo view --json owner,name --jq '.owner.login+"/"+.name'`. Для каждого workflow добавьте в начало README строку вида:

```md
[![Account CI](https://github.com/OWNER/REPO/actions/workflows/account.yml/badge.svg)](https://github.com/OWNER/REPO/actions/workflows/account.yml)
```

В этом проекте бейджи всех четырёх workflow уже добавлены в README после успешных запусков. При переносе проекта замените `OWNER/REPO` на новое имя и аналогично добавьте `auth.yml`, `transaction.yml`, `integration.yml`. Для отчёта сохраните ссылки на четыре зелёных запуска, скриншоты тестовых логов и списка артефактов.
