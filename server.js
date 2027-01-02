const http = require('node:http');
const app = require('./src/app');
const sockets = require('./src/sockets');

const PORT = process.env.PORT || 3000;
const server = http.createServer(app);
sockets.init(server, (process.env.CORS_ORIGINS || '').split(','));

server.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));