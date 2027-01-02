ALTER TABLE restaurants ADD COLUMN last_order_number INTEGER NOT NULL DEFAULT 0;
ALTER TABLE table_sessions ADD UNIQUE (restaurant_id, id);

CREATE TABLE orders (
  id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id    UUID NOT NULL,
  table_session_id UUID NOT NULL,
  order_number     INTEGER NOT NULL,
  status           VARCHAR(10) NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','accepted','preparing','ready','completed','cancelled')),
  subtotal         NUMERIC(10,2) NOT NULL DEFAULT 0,
  idempotency_key  UUID NOT NULL,
  notes            VARCHAR(300),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (restaurant_id, order_number),
  UNIQUE (table_session_id, idempotency_key),
  FOREIGN KEY (restaurant_id, table_session_id) REFERENCES table_sessions (restaurant_id, id)
);

CREATE TABLE order_items (
  id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id     UUID NOT NULL REFERENCES orders(id),
  menu_item_id UUID NOT NULL REFERENCES menu_items(id),
  variant_id   UUID REFERENCES menu_item_variants(id),
  item_name    VARCHAR(120) NOT NULL,
  variant_name VARCHAR(50),
  unit_price   NUMERIC(10,2) NOT NULL,
  quantity     INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE TABLE order_item_addons (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_item_id UUID NOT NULL REFERENCES order_items(id),
  addon_id      UUID NOT NULL REFERENCES addons(id),
  addon_name    VARCHAR(80) NOT NULL,
  unit_price    NUMERIC(10,2) NOT NULL
);

CREATE TABLE order_status_history (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id    UUID NOT NULL REFERENCES orders(id),
  from_status VARCHAR(10),
  to_status   VARCHAR(10) NOT NULL,
  changed_by  UUID REFERENCES users(id),
  changed_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);