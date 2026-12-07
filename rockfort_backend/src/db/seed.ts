import bcrypt from 'bcryptjs'
import { mkdir, writeFile } from 'fs/promises'
import mongoose from 'mongoose'
import path from 'path'
import { env } from '../config/env.js'
import { Organization } from '../models/organization.model.js'
import { User } from '../models/user.model.js'
import { Project } from '../models/project.model.js'
import { Task } from '../models/task.model.js'
import { Contractor } from '../models/contractor.model.js'
import { ProjectDocument } from '../models/document.model.js'
import { Material } from '../models/inventory.model.js'
import { MaterialRequest } from '../models/material-request.model.js'
import { StockMovement } from '../models/stock-movement.model.js'
import { Expense } from '../models/expense.model.js'
import { ActivityLog } from '../models/activity-log.model.js'
import { Notification } from '../models/notification.model.js'

async function seed() {
  if (env.NODE_ENV === 'production') {
    throw new Error('Demo seeding is disabled in production')
  }
  if (!env.SEED_PASSWORD) {
    throw new Error('SEED_PASSWORD is required to run the demo seed')
  }

  await mongoose.connect(env.MONGODB_URI)
  await Promise.all([
    StockMovement.deleteMany({}),
    Expense.deleteMany({}),
    MaterialRequest.deleteMany({}),
    ActivityLog.deleteMany({}),
    Notification.deleteMany({}),
    ProjectDocument.deleteMany({}),
    Task.deleteMany({}),
    Contractor.deleteMany({}),
    Material.deleteMany({}),
    Project.deleteMany({}),
    User.deleteMany({}),
    Organization.deleteMany({}),
  ])

  const passwordHash = await bcrypt.hash(env.SEED_PASSWORD, 12)
  const organizations = await Organization.insertMany([
    { name: 'Rockfort North', slug: 'rockfort-north' },
    { name: 'Rockfort South', slug: 'rockfort-south' },
    { name: 'Rockfort Metro', slug: 'rockfort-metro' },
  ])

  const users: mongoose.InferSchemaType<typeof User.schema>[] = []
  users.push({
    name: 'Super Admin',
    email: 'superadmin@rockfort.local',
    passwordHash,
    role: 'SUPER_ADMIN',
    organizationId: null,
  } as never)

  let userIndex = 1
  for (let organizationIndex = 0; organizationIndex < organizations.length; organizationIndex++) {
    const organization = organizations[organizationIndex]
    const roleNames = [
      ['Organization Admin', 'ORGANIZATION_ADMIN'],
      ['Project Manager', 'PROJECT_MANAGER'],
      ['Site Engineer', 'SITE_ENGINEER'],
      ['Contractor', 'CONTRACTOR'],
    ] as const
    for (let roleIndex = 0; roleIndex < roleNames.length; roleIndex++) {
      const [name, role] = roleNames[roleIndex]
      const roleCount = role === 'CONTRACTOR'
        ? (organizationIndex === 2 ? 6 : 7)
        : 2
      for (let count = 0; count < roleCount; count++) {
        users.push({
          name: `${name} ${organizationIndex + 1}-${count + 1}`,
          email: `user${userIndex++}@rockfort.local`,
          passwordHash,
          role,
          organizationId: organization.id,
        } as never)
      }
    }
  }
  for (let organizationIndex = 0; organizationIndex < organizations.length; organizationIndex++) {
    const organization = organizations[organizationIndex]
    for (let count = 0; count < 2; count++) {
      users.push({
        name: `Sub Organization Admin ${organizationIndex + 1}-${count + 1}`,
        email: `user${userIndex++}@rockfort.local`,
        passwordHash,
        role: 'SUB_ORGANIZATION_ADMIN',
        organizationId: organization.id,
      } as never)
    }
  }
  const createdUsers = await User.insertMany(users)
  const usersByOrganization = new Map<string, typeof createdUsers>()
  for (const organization of organizations) {
    usersByOrganization.set(
      organization.id,
      createdUsers.filter((user) => user.organizationId?.toString() === organization.id),
    )
  }

  const projects: mongoose.InferSchemaType<typeof Project.schema>[] = []
  for (let projectIndex = 0; projectIndex < 10; projectIndex++) {
    const organization = organizations[projectIndex % organizations.length]
    const organizationUsers = usersByOrganization.get(organization.id) ?? []
    const projectManagers = organizationUsers.filter((user) => user.role === 'PROJECT_MANAGER')
    const projectManager = projectManagers[
      Math.floor(projectIndex / organizations.length) % projectManagers.length
    ]
    const isActive = projectIndex % 4 === 0 || projectIndex % 4 === 3
    projects.push({
      organizationId: organization.id,
      name: `Construction Project ${projectIndex + 1}`,
      location: `Site ${projectIndex + 1}, Rockfort`,
      description: `Seeded construction project ${projectIndex + 1}`,
      budget: 250000 + projectIndex * 50000,
      startDate: new Date(2026, 0, 1 + projectIndex),
      expectedCompletionDate: new Date(2026, 11, 1 + projectIndex),
      team: projectManager ? [projectManager.id] : [],
      status: projectIndex % 4 === 0 ? 'ACTIVE' : projectIndex % 4 === 1 ? 'PLANNING' : projectIndex % 4 === 2 ? 'ON_HOLD' : 'COMPLETED',
      phases: [
        {
          name: 'Foundation',
          startDate: new Date(2026, 0, 1 + projectIndex),
          endDate: new Date(2026, 2, 1 + projectIndex),
          milestones: [
            {
              name: 'Site preparation',
              status: projectIndex % 3 === 0 ? 'COMPLETED' : 'PENDING',
              dueDate: new Date(2026, 3, 5 + projectIndex),
            },
            {
              name: 'Foundation inspection',
              status: projectIndex % 4 === 0 ? 'COMPLETED' : 'PENDING',
              dueDate: new Date(2026, 5, 10 + projectIndex),
            },
          ],
        },
        {
          name: 'Structure',
          startDate: new Date(2026, 3, 1 + projectIndex),
          endDate: new Date(2026, 8, 1 + projectIndex),
          milestones: [
            {
              name: 'Structural framing',
              status: isActive && projectIndex % 2 === 0 ? 'COMPLETED' : 'PENDING',
              dueDate: new Date(2026, 9, 8 + projectIndex),
            },
          ],
        },
      ],
    } as never)
  }
  const createdProjects = await Project.insertMany(projects)

  const contractorProfiles: mongoose.InferSchemaType<typeof Contractor.schema>[] = []
  for (let contractorIndex = 0; contractorIndex < 20; contractorIndex++) {
    const organization = organizations[contractorIndex % organizations.length]
    const organizationUsers = usersByOrganization.get(organization.id) ?? []
    const contractorUsers = organizationUsers.filter(
      (user) => user.role === 'CONTRACTOR',
    )
    const contractorUser = contractorUsers[
      Math.floor(contractorIndex / organizations.length) % contractorUsers.length
    ]
    if (!contractorUser) continue
    const organizationProjects = createdProjects.filter(
      (project) => project.organizationId.toString() === organization.id,
    )
    const assignedProject = organizationProjects[
      Math.floor(contractorIndex / organizations.length) % organizationProjects.length
    ]
    if (!assignedProject) continue
    const manager = organizationUsers.find(
      (user) => user.role === 'PROJECT_MANAGER' && assignedProject.team.some((id: mongoose.Types.ObjectId) => id.toString() === user.id),
    )
    const invoiceStatus = ['SUBMITTED', 'APPROVED', 'PAID', 'REJECTED'][contractorIndex % 4]
    const invoiceIsReviewed = ['APPROVED', 'PAID', 'REJECTED'].includes(invoiceStatus)
    const finalProgress = 15 + (contractorIndex * 7) % 80
    contractorProfiles.push({
      organizationId: organization.id,
      userId: contractorUser.id,
      companyName: `Contractor Company ${contractorIndex + 1}`,
      specialization: contractorIndex % 2 === 0 ? 'Civil Works' : 'Mechanical Works',
      contactPhone: `+1-555-${String(contractorIndex).padStart(4, '0')}`,
      agreedCosts: [{ projectId: assignedProject.id, amount: 50000 + contractorIndex * 1000 }],
      assignedProjects: [assignedProject.id],
      workAssignments: ['Foundation', 'Structural work'],
      progress: [
        {
          projectId: assignedProject.id,
          percentComplete: Math.max(5, finalProgress - 18),
          note: 'Site preparation and safety checks completed.',
          createdAt: new Date(2026, 10, 18 + (contractorIndex % 5)),
          updatedAt: new Date(2026, 10, 18 + (contractorIndex % 5)),
        },
        {
          projectId: assignedProject.id,
          percentComplete: Math.max(10, finalProgress - 8),
          note: 'Foundation work and material checks are progressing.',
          createdAt: new Date(2026, 10, 25 + (contractorIndex % 5)),
          updatedAt: new Date(2026, 10, 25 + (contractorIndex % 5)),
        },
        {
          projectId: assignedProject.id,
          percentComplete: finalProgress,
          note: ['Foundation completed', 'Materials delivered', 'Structural work ongoing'][contractorIndex % 3],
          createdAt: new Date(2026, 11, 1 + (contractorIndex % 6)),
          updatedAt: new Date(2026, 11, 1 + (contractorIndex % 6)),
        },
      ],
      invoices: [{
        projectId: assignedProject.id,
        amount: 12000 + contractorIndex * 750,
        status: invoiceStatus,
        approvalHistory: invoiceIsReviewed && manager
          ? [{
              reviewerId: manager.id,
              decision: invoiceStatus === 'REJECTED' ? 'REJECTED' : 'APPROVED',
              comment: invoiceStatus === 'REJECTED' ? 'Please attach the completion report.' : 'Verified against project progress.',
              reviewedAt: new Date(2026, 10, 15 + (contractorIndex % 10)),
            }]
          : [],
      }],
    } as never)
  }
  const createdContractors = await Contractor.insertMany(contractorProfiles)

  const tasks: mongoose.InferSchemaType<typeof Task.schema>[] = []
  const workActivities = [
    'Survey and mark site boundaries',
    'Excavate foundation trenches',
    'Install foundation reinforcement',
    'Pour and cure concrete foundation',
    'Inspect foundation levels',
    'Erect structural columns',
    'Install floor beams and slabs',
    'Complete masonry wall sections',
    'Coordinate electrical conduit rough-in',
    'Verify site safety and housekeeping',
  ]
  for (let taskIndex = 0; taskIndex < 100; taskIndex++) {
    const project = createdProjects[taskIndex % createdProjects.length]
    const organizationUsers = usersByOrganization.get(project.organizationId.toString()) ?? []
    const engineers = organizationUsers.filter(
      (user) => user.role === 'SITE_ENGINEER',
    )
    const engineer = engineers[Math.floor(taskIndex / createdProjects.length) % engineers.length]
    tasks.push({
      organizationId: project.organizationId,
      projectId: project.id,
      title: `${workActivities[taskIndex % workActivities.length]} - ${project.name}`,
      description: `Complete and record ${workActivities[taskIndex % workActivities.length].toLowerCase()} at ${project.location}.`,
      priority: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'][taskIndex % 4],
      deadline: new Date(2026, 11, 8 + (taskIndex % 28)),
      assignees: [engineer.id],
      dependencies: [],
      status: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'][taskIndex % 4],
      comments: [],
      attachments: [],
    } as never)
  }
  const contractorTasks: mongoose.InferSchemaType<typeof Task.schema>[] = createdContractors.map(
    (contractor, contractorIndex) => {
      const projectId = contractor.assignedProjects[0]
      const project = createdProjects.find((item) => item.id === projectId?.toString())
      return {
        organizationId: contractor.organizationId,
        projectId,
        title: `${contractor.workAssignments[contractorIndex % contractor.workAssignments.length]} work checkpoint ${contractorIndex + 1}`,
        description: `Submit a site update for ${contractor.companyName}'s assigned work on ${project?.name ?? 'the assigned project'}.`,
        priority: ['MEDIUM', 'HIGH', 'CRITICAL'][contractorIndex % 3],
        deadline: new Date(2026, 11, 10 + (contractorIndex % 15)),
        assignees: [contractor.userId],
        dependencies: [],
        status: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'][contractorIndex % 4],
        comments: [],
        attachments: [],
      } as never
    },
  )
  const createdTasks = await Task.insertMany([...tasks, ...contractorTasks])

  await mkdir(path.resolve(env.UPLOAD_DIRECTORY), { recursive: true })
  const documentRecords: mongoose.InferSchemaType<typeof ProjectDocument.schema>[] = []
  for (const [projectIndex, project] of createdProjects.entries()) {
    const organizationUsers = usersByOrganization.get(project.organizationId.toString()) ?? []
    const uploader = organizationUsers.find(
      (user) => user.role === 'PROJECT_MANAGER'
        && project.team.some((id: mongoose.Types.ObjectId) => id.toString() === user.id),
    ) ?? organizationUsers.find((user) => user.role === 'ORGANIZATION_ADMIN')
    if (!uploader) continue

    const demoFiles = [
      {
        suffix: 'site-progress-report',
        name: `${project.name} Site Progress Report`,
        category: 'REPORT',
        content: [
          'Rockfort Construction - Site Progress Report',
          `Project: ${project.name}`,
          `Location: ${project.location}`,
          'Update: Site preparation, foundation work, and safety checks are recorded for this project.',
          'This sample report is seeded for the project workspace.',
        ].join('\n'),
      },
      {
        suffix: 'work-scope',
        name: `${project.name} Work Scope`,
        category: 'CONTRACT',
        content: [
          'Rockfort Construction - Work Scope',
          `Project: ${project.name}`,
          `Location: ${project.location}`,
          'Scope: Foundation and structural work, material coordination, and site safety.',
          'This sample work scope is seeded for the project workspace.',
        ].join('\n'),
      },
    ]

    for (const demoFile of demoFiles) {
      const storedName = `rockfort-demo-project-${projectIndex + 1}-${demoFile.suffix}.txt`
      await writeFile(path.resolve(env.UPLOAD_DIRECTORY, storedName), demoFile.content, 'utf8')
      documentRecords.push({
        organizationId: project.organizationId,
        projectId: project.id,
        uploadedBy: uploader.id,
        name: demoFile.name,
        originalName: storedName,
        category: demoFile.category,
        mimeType: 'text/plain',
        size: Buffer.byteLength(demoFile.content),
        storedName,
      } as never)
    }
  }
  const createdDocuments = await ProjectDocument.insertMany(documentRecords)
  await ActivityLog.insertMany([
    ...createdDocuments.map((document) => ({
      organizationId: document.organizationId,
      actorId: document.uploadedBy,
      action: 'DOCUMENT_UPLOADED',
      resourceType: 'Document',
      resourceId: document.id,
      details: { projectId: document.projectId, name: document.name },
    })),
    ...createdTasks.slice(tasks.length).map((task) => ({
      organizationId: task.organizationId,
      actorId: task.assignees[0],
      action: 'CONTRACTOR_WORK_REPORTED',
      resourceType: 'Task',
      resourceId: task._id,
      details: { projectId: task.projectId, title: task.title },
    })),
  ])

  type SeedNotification = {
    organizationId: mongoose.Types.ObjectId
    recipientId: mongoose.Types.ObjectId
    type: 'ASSIGNMENT' | 'PROJECT_UPDATE' | 'DOCUMENT'
    title: string
    message: string
    resourceType: 'Task' | 'Document'
    resourceId: mongoose.Types.ObjectId
    readAt: Date | null
    createdAt: Date
    updatedAt: Date
  }
  const notificationRecords: SeedNotification[] = []
  for (const [recipientIndex, recipient] of createdUsers.entries()) {
    const organizationProjects = recipient.organizationId
      ? createdProjects.filter(
          (project) => project.organizationId.toString() === recipient.organizationId?.toString(),
        )
      : createdProjects
    const assignedTask = createdTasks.find((task) =>
      task.assignees.some((id: mongoose.Types.ObjectId) => id.toString() === recipient.id),
    )
    const managedProject = createdProjects.find((project) =>
      project.team.some((id: mongoose.Types.ObjectId) => id.toString() === recipient.id),
    )
    const project = (assignedTask && createdProjects.find(
      (item) => item.id === assignedTask.projectId.toString(),
    )) ?? managedProject ?? organizationProjects[recipientIndex % organizationProjects.length]
    if (!project) return []

    const projectTask = assignedTask?.projectId.toString() === project.id
      ? assignedTask
      : createdTasks.find((task) => task.projectId.toString() === project.id)
    const document = createdDocuments.find(
      (item) => item.projectId.toString() === project.id,
    )
    if (!projectTask || !document) continue

    const createdAt = new Date(2026, 11, 1 + (recipientIndex % 6))
    const isAssigned = projectTask.assignees.some(
      (id: mongoose.Types.ObjectId) => id.toString() === recipient.id,
    )
    const organizationId = project.organizationId
    notificationRecords.push(
      {
        organizationId,
        recipientId: recipient._id,
        type: isAssigned ? 'ASSIGNMENT' : 'PROJECT_UPDATE',
        title: isAssigned ? 'Work task assigned' : 'Project work update',
        message: isAssigned
          ? `You are assigned to ${projectTask.title}.`
          : `${project.name} has an updated construction task: ${projectTask.title}.`,
        resourceType: 'Task',
        resourceId: projectTask._id,
        readAt: recipientIndex % 2 === 0 ? createdAt : null,
        createdAt,
        updatedAt: createdAt,
      },
      {
        organizationId,
        recipientId: recipient._id,
        type: 'DOCUMENT',
        title: 'Project document available',
        message: `${document.name} is available for ${project.name}.`,
        resourceType: 'Document',
        resourceId: document._id,
        readAt: recipientIndex % 3 === 0 ? createdAt : null,
        createdAt,
        updatedAt: createdAt,
      },
    )
  }
  await Notification.insertMany(notificationRecords)

  const materials: mongoose.InferSchemaType<typeof Material.schema>[] = []
  for (let materialIndex = 0; materialIndex < 50; materialIndex++) {
    const organization = organizations[materialIndex % organizations.length]
    materials.push({
      organizationId: organization.id,
      name: `Construction Material ${materialIndex + 1}`,
      sku: `MAT-${String(materialIndex + 1).padStart(3, '0')}`,
      unit: materialIndex % 3 === 0 ? 'bags' : materialIndex % 3 === 1 ? 'tons' : 'pieces',
      quantity: 100 + materialIndex * 5,
      reserved: materialIndex % 7,
    } as never)
  }
  const createdMaterials = await Material.insertMany(materials)

  const approvalRequests: Array<{
    organizationId: mongoose.Types.ObjectId
    projectId: mongoose.Types.ObjectId
    engineerId: mongoose.Types.ObjectId
    materialId: mongoose.Types.ObjectId
    quantity: number
    status: 'PENDING' | 'APPROVED' | 'REJECTED'
    idempotencyKey: string
    approvalHistory: Array<{
      reviewerId: mongoose.Types.ObjectId
      decision: 'APPROVED' | 'REJECTED'
      comment: string
      reviewedAt: Date
    }>
  }> = []
  for (let requestIndex = 0; requestIndex < 30; requestIndex++) {
    const project = createdProjects[requestIndex % createdProjects.length]
    const organizationUsers = usersByOrganization.get(project.organizationId.toString()) ?? []
    const engineers = organizationUsers.filter((user) => user.role === 'SITE_ENGINEER')
    const engineer = engineers[Math.floor(requestIndex / createdProjects.length) % engineers.length]
    const managers = organizationUsers.filter((user) => user.role === 'PROJECT_MANAGER')
    const reviewer = managers[requestIndex % managers.length]
    const organizationMaterials = createdMaterials.filter(
      (item) => item.organizationId.toString() === project.organizationId.toString(),
    )
    const material = organizationMaterials[Math.floor(requestIndex / 3) % organizationMaterials.length]
    const status = requestIndex % 3 === 0 ? 'APPROVED' : requestIndex % 3 === 1 ? 'REJECTED' : 'PENDING'
    if (!engineer || !reviewer || !material) continue
    approvalRequests.push({
      organizationId: new mongoose.Types.ObjectId(project.organizationId.toString()),
      projectId: new mongoose.Types.ObjectId(project.id),
      engineerId: new mongoose.Types.ObjectId(engineer.id),
      materialId: new mongoose.Types.ObjectId(material.id),
      quantity: 5 + (requestIndex % 10),
      status,
      idempotencyKey: `seed-request-${requestIndex + 1}`,
      approvalHistory: status === 'PENDING'
        ? []
        : [{
            reviewerId: new mongoose.Types.ObjectId(reviewer.id),
            decision: status === 'APPROVED' ? 'APPROVED' : 'REJECTED',
            comment: status === 'APPROVED' ? 'Approved for scheduled site work.' : 'Revise the requested quantity and resubmit.',
            reviewedAt: new Date(2026, 10, 12 + (requestIndex % 15)),
          }],
    })
  }
  await MaterialRequest.insertMany(approvalRequests)
  await Promise.all(createdMaterials.map(async (material) => {
    const reserved = approvalRequests
      .filter((request) =>
        request.status === 'APPROVED'
        && request.materialId.toString() === material.id,
      )
      .reduce((total, request) => total + request.quantity, 0)
    await Material.updateOne(
      { _id: material.id },
      { $set: { reserved } },
    )
  }))

  await Expense.insertMany(createdProjects.flatMap((project, projectIndex) => {
    const amounts = [18000 + projectIndex * 1200, 7200 + projectIndex * 500]
    return amounts.map((amount, expenseIndex) => ({
      organizationId: project.organizationId,
      projectId: project.id,
      description: expenseIndex === 0 ? 'Site material delivery' : 'Equipment rental',
      type: expenseIndex === 0 ? 'MATERIAL' : 'EQUIPMENT',
      amount,
      expenseDate: new Date(2026, 10, 4 + expenseIndex * 10),
      idempotencyKey: `seed-expense-${project.id}-${expenseIndex}`,
    }))
  }))

  console.log('Demo data seeded successfully.')
  console.log(`Organizations: ${organizations.length}`)
  console.log(`Users: ${createdUsers.length}`)
  console.log(`Projects: ${createdProjects.length}`)
  console.log(`Tasks: ${createdTasks.length}`)
  console.log(`Contractors: ${createdContractors.length}`)
  console.log(`Documents: ${createdDocuments.length}`)
  console.log(`Notifications: ${notificationRecords.length}`)
  console.log(`Materials: ${createdMaterials.length}`)
  console.log(`Approval requests: ${approvalRequests.length}`)
  await mongoose.disconnect()
}

seed().catch(async (error) => {
  console.error('Seeding failed:', error)
  await mongoose.disconnect()
  process.exit(1)
})
