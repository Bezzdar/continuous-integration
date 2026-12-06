CREATE TABLE IF NOT EXISTS operations (
 operation_id uuid PRIMARY KEY,
 user_id uuid NOT NULL,
 recipient_id uuid,
 amount bigint NOT NULL CHECK (amount > 0),
 type text NOT NULL CHECK (type IN ('DEPOSIT','WITHDRAWL','TRANSFER')),
 status text NOT NULL CHECK (status IN ('PENDING','COMPLETED','FAILED')),
 failure_reason text,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS operations_user_created_idx ON operations(user_id,created_at DESC);
CREATE TABLE IF NOT EXISTS transaction_outbox (event_id uuid PRIMARY KEY,topic text NOT NULL,payload jsonb NOT NULL,published_at timestamptz,created_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS transaction_inbox (event_id uuid PRIMARY KEY,received_at timestamptz NOT NULL DEFAULT now());
