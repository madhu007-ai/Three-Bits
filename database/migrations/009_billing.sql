CREATE TABLE restaurant_settings (
  restaurant_id UUID PRIMARY KEY REFERENCES restaurants(id),
  vat_rate      NUMERIC(5,2) NOT NULL CHECK (vat_rate BETWEEN 0 AND 100)
);

CREATE TABLE discounts (
  id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id   UUID NOT NULL REFERENCES restaurants(id),
  name            VARCHAR(80) NOT NULL,
  type            VARCHAR(10) NOT NULL CHECK (type IN ('percentage', 'flat')),
  value           NUMERIC(10,2) NOT NULL CHECK (value > 0),
  min_bill_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (min_bill_amount >= 0),
  starts_at       TIMESTAMPTZ,
  ends_at         TIMESTAMPTZ,
  is_active       BOOLEAN NOT NULL DEFAULT TRUE,
  CHECK (type <> 'percentage' OR value <= 100)
);

ALTER TABLE restaurants ADD COLUMN last_bill_number INTEGER NOT NULL DEFAULT 0;

CREATE TABLE bills (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id    UUID NOT NULL,
  table_session_id UUID NOT NULL,
  bill_number      INTEGER NOT NULL,
  subtotal         NUMERIC(10,2) NOT NULL,
  discount_id      UUID REFERENCES discounts(id),
  discount_name    VARCHAR(80),
  discount_amount  NUMERIC(10,2) NOT NULL,
  total            NUMERIC(10,2) NOT NULL,
  vat_rate         NUMERIC(5,2) NOT NULL,
  taxable_amount   NUMERIC(10,2) NOT NULL,
  vat_amount       NUMERIC(10,2) NOT NULL,
  status           VARCHAR(10) NOT NULL DEFAULT 'unpaid'
    CHECK (status IN ('unpaid', 'paid', 'void')),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, bill_number),
  FOREIGN KEY (restaurant_id, table_session_id) REFERENCES table_sessions (restaurant_id, id)
);

CREATE UNIQUE INDEX one_live_bill_idx ON bills (table_session_id) WHERE status <> 'void';