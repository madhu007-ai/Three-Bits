const categories = require('../repositories/category.repository');

async function create(restaurantId, data) {
    try {
        return await categories.create(restaurantId, data);
    } catch (error) {
        if (error.code === '23505') return null; // duplicate name
        throw error;
    }
}

module.exports = { create, findAll: categories.findAll };