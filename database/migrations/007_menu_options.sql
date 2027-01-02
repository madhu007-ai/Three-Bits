ALTER TABLE menu_items ADD UNIQUE (restaurant_id, id);

CREATE TABLE menu_item_variants (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL,
  menu_item_id  UUID NOT NULL,
  name          VARCHAR(50) NOT NULL,
  price         NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  is_available  BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (menu_item_id, name),
  FOREIGN KEY (restaurant_id, menu_item_id) REFERENCES menu_items (restaurant_id, id)
);

CREATE TABLE addons (
  id            UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  restaurant_id UUID NOT NULL REFERENCES restaurants(id),
  name          VARCHAR(80) NOT NULL,
  price         NUMERIC(10,2) NOT NULL CHECK (price >= 0),
  is_available  BOOLEAN NOT NULL DEFAULT TRUE,
  is_active     BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (restaurant_id, name),
  UNIQUE (restaurant_id, id)
);

CREATE TABLE menu_item_addons (
  restaurant_id UUID NOT NULL,
  menu_item_id  UUID NOT NULL,
  addon_id      UUID NOT NULL,
  PRIMARY KEY (menu_item_id, addon_id),
  FOREIGN KEY (restaurant_id, menu_item_id) REFERENCES menu_items (restaurant_id, id),
  FOREIGN KEY (restaurant_id, addon_id) REFERENCES addons (restaurant_id, id)
);