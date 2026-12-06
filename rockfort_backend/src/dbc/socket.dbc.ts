import type { Server as SocketServer } from 'socket.io'

export class SocketService {
  private socketServer: SocketServer | null = null

  setServer(server: SocketServer) {
    this.socketServer = server
  }

  emitToOrganization(
    organizationId: string,
    event: string,
    payload: unknown,
  ) {
    this.socketServer?.to(`organization:${organizationId}`).emit(event, payload)
  }

  emitToUser(
    userId: string,
    event: string,
    payload: unknown,
  ) {
    this.socketServer?.to(`user:${userId}`).emit(event, payload)
  }

  emitToProject(
    projectId: string,
    event: string,
    payload: unknown,
  ) {
    this.socketServer?.to(`project:${projectId}`).emit(event, payload)
  }
}

export const socketService = new SocketService()
