import http from 'http';
import { Server as SocketServer } from 'socket.io';
import { createApp } from './app.js';
import { env } from './config/env.js';
import { connectDB, disconnectDatabase } from './db/index.js';
import jwt from 'jsonwebtoken';
import { socketService } from './dbc/socket.dbc.js';
import { Contractor } from './models/contractor.model.js';
import { Project } from './models/project.model.js';
import { Task } from './models/task.model.js';
async function start() {
    await connectDB();
    const app = createApp();
    const server = http.createServer(app);
    const io = new SocketServer(server, {
        cors: { origin: env.CLIENT_URL, credentials: true },
    });
    socketService.setServer(io);
    io.on('connection', async (socket) => {
        const token = typeof socket.handshake.auth?.token === 'string'
            ? socket.handshake.auth.token
            : '';
        try {
            const payload = jwt.verify(token, env.JWT_SECRET);
            if (payload.organizationId && payload.role !== 'CONTRACTOR') {
                socket.join(`organization:${payload.organizationId}`);
            }
            const subject = typeof payload.sub === 'string' ? payload.sub : '';
            if (subject)
                socket.join(`user:${subject}`);
            if (payload.role === 'CONTRACTOR' && subject) {
                const contractor = await Contractor.findOne({
                    userId: subject,
                    organizationId: payload.organizationId,
                }).select('assignedProjects');
                for (const projectId of contractor?.assignedProjects ?? []) {
                    socket.join(`project:${projectId.toString()}`);
                }
            }
            else if (payload.role === 'SUPER_ADMIN') {
                const projects = await Project.find({}).select('_id');
                for (const project of projects) {
                    socket.join(`project:${project.id}`);
                }
            }
            else if (subject && payload.organizationId) {
                if (payload.role === 'PROJECT_MANAGER') {
                    const projects = await Project.find({
                        organizationId: payload.organizationId,
                        team: subject,
                    }).select('_id');
                    for (const project of projects)
                        socket.join(`project:${project.id}`);
                }
                else if (payload.role === 'SITE_ENGINEER') {
                    const tasks = await Task.find({
                        organizationId: payload.organizationId,
                        assignees: subject,
                    }).distinct('projectId');
                    for (const projectId of tasks)
                        socket.join(`project:${projectId.toString()}`);
                }
            }
        }
        catch {
            socket.emit('connected', { status: 'unauthorized' });
            socket.disconnect(true);
            return;
        }
        socket.emit('connected', { status: 'ok' });
    });
    server.listen(env.PORT, () => {
        console.log(`Rockfort API listening on http://localhost:${env.PORT}`);
    });
    const shutdown = async () => {
        await disconnectDatabase();
        server.close(() => process.exit(0));
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}
start().catch((error) => {
    console.error('Backend startup failed:', error);
    process.exit(1);
});
