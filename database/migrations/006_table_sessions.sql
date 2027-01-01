ALTER TABLE restaurant_tables ADD UNIQUE (restaurant_id, id);

CREATE TABLE table_sessions (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL,
  table_id      UUID NOT NULL,
  status        VARCHAR(10) NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at    TIMESTAMPTZ NOT NULL DEFAULT now() + INTERVAL '3 hours',
  closed_at     TIMESTAMPTZ,
  FOREIGN KEY (restaurant_id, table_id) REFERENCES restaurant_tables (restaurant_id, id)
);

CREATE UNIQUE INDEX one_open_session_idx ON table_sessions (table_id) WHERE status = 'open';