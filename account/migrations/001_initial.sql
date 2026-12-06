CREATE TABLE IF NOT EXISTS users (
 id uuid PRIMARY KEY,
 email text NOT NULL UNIQUE,
 password_hash text NOT NULL,
 name text,
 balance bigint NOT NULL DEFAULT 0 CHECK (balance >= 0)
);
CREATE TABLE IF NOT EXISTS balance_operation (
 operation_id uuid PRIMARY KEY,
 type text NOT NULL,
 amount bigint NOT NULL CHECK (amount > 0),
 status text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE IF NOT EXISTS account_inbox (event_id uuid PRIMARY KEY, received_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS account_outbox (event_id uuid PRIMARY KEY, payload jsonb NOT NULL, published_at timestamptz);
