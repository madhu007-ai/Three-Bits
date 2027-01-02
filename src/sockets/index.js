const { Server } = require('socket.io');
const jwt = require('jsonwebtoken');
const users = require('../repositories/user.repository');
const customers = require('../repositories/customer.repository');

let io;

function init(server, origin) {
    io = new Server(server, { cors: { origin } });

    io.use(async (socket, next) => {
        try {
            const payload = jwt.verify(socket.handshake.auth?.token, process.env.JWT_SECRET,
                { algorithms: ['HS256'] });
            if (payload.aud === 'guest') {
                const session = await customers.findOpenSession(payload.sessionId);
                if (!session) throw new Error('Closed');
                socket.data.room = `session:${session.id}`;
            } else {
                const user = await users.findById(payload.sub);
                if (!user?.is_active) throw new Error('Inactive');
                socket.data.room = `restaurant:${user.restaurant_id}:staff`;
            }
            socket.data.expiresAt = payload.exp * 1000;
            next();
        } catch {
            next(new Error('Unauthorized'));
        }
    });

    io.on('connection', (socket) => {
        socket.join(socket.data.room);
        const timer = setTimeout(() => socket.disconnect(true), socket.data.expiresAt - Date.now());
        socket.on('disconnect', () => clearTimeout(timer));
    });
}

function publishOrder(event, restaurantId, sessionId, order) {
    io?.to([`restaurant:${restaurantId}:staff`, `session:${sessionId}`]).emit(event, order);
}

module.exports = { init, publishOrder };