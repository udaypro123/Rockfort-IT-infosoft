import mongoose from 'mongoose'

export const TASK_STATUSES = ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'] as const
export const TASK_PRIORITIES = ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'] as const

const commentSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    text: { type: String, required: true, trim: true },
  },
  { timestamps: true },
)

const taskSchema = new mongoose.Schema(
  {
    organizationId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    projectId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: true,
    },
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    priority: { type: String, enum: TASK_PRIORITIES, default: 'MEDIUM' },
    deadline: { type: Date },
    assignees: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    dependencies: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Task' }],
    status: { type: String, enum: TASK_STATUSES, default: 'TODO' },
    comments: { type: [commentSchema], default: [] },
    attachments: [{ type: String, trim: true }],
  },
  { timestamps: true },
)

taskSchema.index({ organizationId: 1, projectId: 1, status: 1 })
taskSchema.index({ organizationId: 1, title: 1 })
taskSchema.index({ organizationId: 1, priority: 1, deadline: 1 })

export const Task =
  mongoose.models.Task ||
  mongoose.model('Task', taskSchema)
