import { useEffect, useRef } from 'react'
import { io, type Socket } from 'socket.io-client'
import { api } from '../../../shared/api/client'
import type {
  ActivityRecord,
  NotificationRecord,
  ProjectRecord,
  TaskRecord,
} from '../../../shared/types'

type SocketCallbacks = {
  token: string | null
  projectFilter: string
  onTasks: (tasks: TaskRecord[]) => void
  onProjects: (projects: ProjectRecord[]) => void
  onNotification: (notification: NotificationRecord) => void
  onActivity: (activity: ActivityRecord[]) => void
}

export function useWorkspaceSocket(callbacks: SocketCallbacks) {
  const callbacksRef = useRef(callbacks)

  useEffect(() => {
    callbacksRef.current = callbacks
  }, [callbacks])

  useEffect(() => {
    if (!callbacks.token) return

    const socket: Socket = io(
      import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000',
      {
        auth: { token: callbacks.token },
        transports: ['websocket'],
        reconnection: true,
        reconnectionAttempts: 10,
      },
    )

    const refetchTasks = () => {
      const projectFilter = callbacksRef.current.projectFilter
      void api
        .get<{ tasks: TaskRecord[] }>(
          `/tasks${projectFilter ? `?projectId=${projectFilter}` : ''}`,
        )
        .then((response) => callbacksRef.current.onTasks(response.data.tasks))
    }

    socket.on('task.created', refetchTasks)
    socket.on('task.status.changed', refetchTasks)
    socket.on('task.comment.added', refetchTasks)
    socket.on('project.created', () => {
      void api
        .get<{ projects: ProjectRecord[] }>('/projects')
        .then((response) => callbacksRef.current.onProjects(response.data.projects))
    })
    socket.on('project.updated', () => {
      void api
        .get<{ projects: ProjectRecord[] }>('/projects')
        .then((response) => callbacksRef.current.onProjects(response.data.projects))
    })
    socket.on('notification.created', (notification: NotificationRecord) => {
      callbacksRef.current.onNotification(notification)
    })
    socket.on('activity.created', () => {
      void api
        .get<{ activity: ActivityRecord[] }>('/notifications/activity')
        .then((response) => callbacksRef.current.onActivity(response.data.activity))
    })
    socket.on('connect', refetchTasks)

    return () => {
      socket.disconnect()
    }
  }, [callbacks.token])
}
