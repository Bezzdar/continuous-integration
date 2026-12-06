.PHONY: setup up down status logs test test-account test-auth test-transaction test-integration demo
setup:
	@test -f .env || cp .env.example .env
	@for s in account auth transaction; do npm ci --prefix $$s; done
up:
	docker compose up --build -d
down:
	docker compose down
status:
	docker compose ps
logs:
	docker compose logs -f
test: test-account test-auth test-transaction test-integration
test-account:
	npm test --prefix account
test-auth:
	npm test --prefix auth
test-transaction:
	npm test --prefix transaction
test-integration:
	@echo 'Интеграционный тест ещё не реализован' >&2; exit 1
demo:
	@echo 'Демонстрация ещё не реализована' >&2; exit 1
