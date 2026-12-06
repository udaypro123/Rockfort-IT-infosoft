import { Router } from 'express'
import { authenticate } from '../middleware/auth.middleware.js'
import {
  getActivity,
  getNotifications,
  readAllNotifications,
  readNotification,
} from '../controllers/notification.controller.js'

export const notificationRouter = Router()

notificationRouter.use(authenticate)
notificationRouter.get('/', getNotifications)
notificationRouter.get('/activity', getActivity)
notificationRouter.patch('/read-all', readAllNotifications)
notificationRouter.patch('/:id/read', readNotification)
