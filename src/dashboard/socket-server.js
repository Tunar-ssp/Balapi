import { Server } from 'socket.io';

export class SocketServer {

    constructor(httpServer, collector, customPort = null) {
        this.collector = collector;

        const opts = {
            cors: {
                origin: '*',
                methods: ['GET', 'POST'],
            },
        };

        if (customPort) {
            this.io = new Server(customPort, opts);
            console.log(`📡 Socket.IO dashboard engine listening on port ${customPort}`);
        } else {
            this.io = new Server(httpServer, opts);
            console.log(`📡 Socket.IO dashboard engine attached to main server`);
        }

        this.io.on('connection', (socket) => {
            console.log(`   └─ Dashboard client connected (${socket.id})`);

            socket.emit('pool:snapshot', this.collector.getSnapshot());

            socket.on('disconnect', () => {
                console.log(`   └─ Dashboard client disconnected (${socket.id})`);
            });
        });

        this.broadcastInterval = setInterval(() => {
            if (this.io.engine.clientsCount > 0) {
                this.io.emit('pool:snapshot', this.collector.getSnapshot());
            }
        }, 1000);
    }

    destroy() {
        clearInterval(this.broadcastInterval);
        this.io.close();
    }
}