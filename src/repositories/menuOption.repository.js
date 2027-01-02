const pool = require('../config/db');

async function one(sql, values) {
    const result = await pool.query(sql, values);
    return result.rows[0];
}

const createVariant = (restaurantId, itemId, name, price) => one(
    `INSERT INTO menu_item_variants (restaurant_id, menu_item_id, name, price)
   SELECT restaurant_id, id, $3, $4 FROM menu_items
   WHERE restaurant_id = $1 AND id = $2 AND is_active
   RETURNING id, name, price`,
    [restaurantId, itemId, name, price]
);

const createAddon = (restaurantId, name, price) => one(
    `INSERT INTO addons (restaurant_id, name, price)
   VALUES ($1, $2, $3) RETURNING id, name, price`,
    [restaurantId, name, price]
);

const linkAddon = (restaurantId, itemId, addonId) => one(
    `INSERT INTO menu_item_addons (restaurant_id, menu_item_id, addon_id)
   SELECT i.restaurant_id, i.id, a.id
   FROM menu_items i JOIN addons a ON a.restaurant_id = i.restaurant_id
   WHERE i.restaurant_id = $1 AND i.id = $2 AND a.id = $3 AND i.is_active AND a.is_active
   ON CONFLICT (menu_item_id, addon_id) DO UPDATE SET addon_id = EXCLUDED.addon_id
   RETURNING menu_item_id AS "menuItemId", addon_id AS "addonId"`,
    [restaurantId, itemId, addonId]
);

module.exports = { createVariant, createAddon, linkAddon };