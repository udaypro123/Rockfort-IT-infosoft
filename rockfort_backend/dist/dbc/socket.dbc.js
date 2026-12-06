export class SocketService {
    socketServer = null;
    setServer(server) {
        this.socketServer = server;
    }
    emitToOrganization(organizationId, event, payload) {
        this.socketServer?.to(`organization:${organizationId}`).emit(event, payload);
    }
    emitToUser(userId, event, payload) {
        this.socketServer?.to(`user:${userId}`).emit(event, payload);
    }
    emitToProject(projectId, event, payload) {
        this.socketServer?.to(`project:${projectId}`).emit(event, payload);
    }
}
export const socketService = new SocketService();
