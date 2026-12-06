-include .env
export INTERNAL_API_KEY

.PHONY: setup up down status logs test test-account test-auth test-transaction test-integration demo
.env: .env.example
	cp .env.example .env
setup: .env
	@for s in account auth transaction; do if [ ! -f $$s/node_modules/.package-lock.json ] || [ $$s/package-lock.json -nt $$s/node_modules/.package-lock.json ]; then npm ci --prefix $$s; fi; done
up: .env
	docker compose up --build --wait -d
down:
	docker compose down
status:
	docker compose ps
logs:
	docker compose logs -f
test: setup
	bash scripts/run-isolated-tests.sh all
test-account: setup
	bash scripts/run-isolated-tests.sh account
test-auth: setup
	bash scripts/run-isolated-tests.sh auth
test-transaction: setup
	bash scripts/run-isolated-tests.sh transaction
test-integration: setup
	bash scripts/run-isolated-tests.sh integration
demo: setup up
	node scripts/integration.mjs
