-include .env
export INTERNAL_API_KEY

.PHONY: setup up down status logs test test-account test-auth test-transaction test-integration demo
setup:
	@test -f .env || cp .env.example .env
	@for s in account auth transaction; do npm ci --prefix $$s; done
up:
	docker compose up --build --wait -d
down:
	docker compose down
status:
	docker compose ps
logs:
	docker compose logs -f
test: test-account test-auth test-transaction test-integration
test-account:
	npm test --prefix account
	npm run test:e2e --prefix account
test-auth:
	npm test --prefix auth
	npm run test:e2e --prefix auth
test-transaction:
	npm test --prefix transaction
	npm run test:e2e --prefix transaction
test-integration:
	node scripts/integration.mjs
	node scripts/recovery.mjs
demo:
	node scripts/integration.mjs
