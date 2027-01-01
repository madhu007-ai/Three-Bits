CREATE TABLE audit_logs (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  restaurant_id UUID NOT NULL REFERENCES restaurants(id),
  user_id       UUID NOT NULL REFERENCES users(id),
  action        VARCHAR(50) NOT NULL,
  entity_id     UUID NOT NULL,
  old_value     TEXT,
  new_value     TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP INDEX menu_items_name_idx;
CREATE UNIQUE INDEX menu_items_name_idx
  ON menu_items (restaurant_id, lower(name)) WHERE is_active;