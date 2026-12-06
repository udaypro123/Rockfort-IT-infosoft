import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import { Organization } from '../models/organization.model.js';
import { User } from '../models/user.model.js';
import { Project } from '../models/project.model.js';
import { Task } from '../models/task.model.js';
import { Contractor } from '../models/contractor.model.js';
import { Material } from '../models/inventory.model.js';
import { MaterialRequest } from '../models/material-request.model.js';
import { StockMovement } from '../models/stock-movement.model.js';
import { Expense } from '../models/expense.model.js';
async function seed() {
    if (env.NODE_ENV === 'production') {
        throw new Error('Demo seeding is disabled in production');
    }
    if (!env.SEED_PASSWORD) {
        throw new Error('SEED_PASSWORD is required to run the demo seed');
    }
    await mongoose.connect(env.MONGODB_URI);
    await Promise.all([
        StockMovement.deleteMany({}),
        Expense.deleteMany({}),
        MaterialRequest.deleteMany({}),
        Task.deleteMany({}),
        Contractor.deleteMany({}),
        Material.deleteMany({}),
        Project.deleteMany({}),
        User.deleteMany({}),
        Organization.deleteMany({}),
    ]);
    const passwordHash = await bcrypt.hash(env.SEED_PASSWORD, 12);
    const organizations = await Organization.insertMany([
        { name: 'Rockfort North', slug: 'rockfort-north' },
        { name: 'Rockfort South', slug: 'rockfort-south' },
        { name: 'Rockfort Metro', slug: 'rockfort-metro' },
    ]);
    const users = [];
    users.push({
        name: 'Super Admin',
        email: 'superadmin@rockfort.local',
        passwordHash,
        role: 'SUPER_ADMIN',
        organizationId: null,
    });
    let userIndex = 1;
    for (let organizationIndex = 0; organizationIndex < organizations.length; organizationIndex++) {
        const organization = organizations[organizationIndex];
        const roleNames = [
            ['Organization Admin', 'ORGANIZATION_ADMIN'],
            ['Project Manager', 'PROJECT_MANAGER'],
            ['Site Engineer', 'SITE_ENGINEER'],
            ['Contractor', 'CONTRACTOR'],
        ];
        for (let roleIndex = 0; roleIndex < roleNames.length; roleIndex++) {
            const [name, role] = roleNames[roleIndex];
            const roleCount = role === 'CONTRACTOR'
                ? (organizationIndex === 2 ? 6 : 7)
                : 2;
            for (let count = 0; count < roleCount; count++) {
                users.push({
                    name: `${name} ${organizationIndex + 1}-${count + 1}`,
                    email: `user${userIndex++}@rockfort.local`,
                    passwordHash,
                    role,
                    organizationId: organization.id,
                });
            }
        }
    }
    for (let organizationIndex = 0; organizationIndex < organizations.length; organizationIndex++) {
        const organization = organizations[organizationIndex];
        for (let count = 0; count < 2; count++) {
            users.push({
                name: `Sub Organization Admin ${organizationIndex + 1}-${count + 1}`,
                email: `user${userIndex++}@rockfort.local`,
                passwordHash,
                role: 'SUB_ORGANIZATION_ADMIN',
                organizationId: organization.id,
            });
        }
    }
    const createdUsers = await User.insertMany(users);
    const superAdmin = createdUsers.find((user) => user.role === 'SUPER_ADMIN');
    const usersByOrganization = new Map();
    for (const organization of organizations) {
        usersByOrganization.set(organization.id, createdUsers.filter((user) => user.organizationId?.toString() === organization.id));
    }
    const projects = [];
    for (let projectIndex = 0; projectIndex < 10; projectIndex++) {
        const organization = organizations[projectIndex % organizations.length];
        const organizationUsers = usersByOrganization.get(organization.id) ?? [];
        const projectManagers = organizationUsers.filter((user) => user.role === 'PROJECT_MANAGER');
        const projectManager = projectManagers[Math.floor(projectIndex / organizations.length) % projectManagers.length];
        const isActive = projectIndex % 4 === 0 || projectIndex % 4 === 3;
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
        });
    }
    const createdProjects = await Project.insertMany(projects);
    const contractorProfiles = [];
    for (let contractorIndex = 0; contractorIndex < 20; contractorIndex++) {
        const organization = organizations[contractorIndex % organizations.length];
        const organizationUsers = usersByOrganization.get(organization.id) ?? [];
        const contractorUsers = organizationUsers.filter((user) => user.role === 'CONTRACTOR');
        const contractorUser = contractorUsers[Math.floor(contractorIndex / organizations.length) % contractorUsers.length];
        if (!contractorUser)
            continue;
        const organizationProjects = createdProjects.filter((project) => project.organizationId.toString() === organization.id);
        const assignedProject = organizationProjects[Math.floor(contractorIndex / organizations.length) % organizationProjects.length];
        if (!assignedProject)
            continue;
        const manager = organizationUsers.find((user) => user.role === 'PROJECT_MANAGER' && assignedProject.team.some((id) => id.toString() === user.id));
        const invoiceStatus = ['SUBMITTED', 'APPROVED', 'PAID', 'REJECTED'][contractorIndex % 4];
        const invoiceIsReviewed = ['APPROVED', 'PAID', 'REJECTED'].includes(invoiceStatus);
        contractorProfiles.push({
            organizationId: organization.id,
            userId: contractorUser.id,
            companyName: `Contractor Company ${contractorIndex + 1}`,
            specialization: contractorIndex % 2 === 0 ? 'Civil Works' : 'Mechanical Works',
            contactPhone: `+1-555-${String(contractorIndex).padStart(4, '0')}`,
            agreedCosts: [{ projectId: assignedProject.id, amount: 50000 + contractorIndex * 1000 }],
            assignedProjects: [assignedProject.id],
            workAssignments: ['Foundation', 'Structural work'],
            progress: [{
                    projectId: assignedProject.id,
                    percentComplete: 15 + (contractorIndex * 7) % 80,
                    note: ['Foundation completed', 'Materials delivered', 'Structural work ongoing'][contractorIndex % 3],
                    createdAt: new Date(2026, 10, 20 + (contractorIndex % 8)),
                    updatedAt: new Date(2026, 10, 20 + (contractorIndex % 8)),
                }],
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
        });
    }
    const createdContractors = await Contractor.insertMany(contractorProfiles);
    void superAdmin;
    const tasks = [];
    for (let taskIndex = 0; taskIndex < 100; taskIndex++) {
        const project = createdProjects[taskIndex % createdProjects.length];
        const organizationUsers = usersByOrganization.get(project.organizationId.toString()) ?? [];
        const engineers = organizationUsers.filter((user) => user.role === 'SITE_ENGINEER');
        const engineer = engineers[Math.floor(taskIndex / createdProjects.length) % engineers.length];
        const projectContractor = createdContractors.find((contractor) => contractor.assignedProjects.some((id) => id.toString() === project.id));
        const contractorUserId = projectContractor?.userId.toString();
        const assigneeId = taskIndex % 3 === 0 && contractorUserId
            ? contractorUserId
            : engineer.id;
        tasks.push({
            organizationId: project.organizationId,
            projectId: project.id,
            title: `Construction Task ${taskIndex + 1}`,
            description: `Seeded task ${taskIndex + 1} for ${project.name}`,
            priority: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'][taskIndex % 4],
            deadline: new Date(2026, 8, 1 + (taskIndex % 28)),
            assignees: [assigneeId],
            dependencies: [],
            status: ['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE'][taskIndex % 4],
            comments: [],
            attachments: [],
        });
    }
    await Task.insertMany(tasks);
    const materials = [];
    for (let materialIndex = 0; materialIndex < 50; materialIndex++) {
        const organization = organizations[materialIndex % organizations.length];
        materials.push({
            organizationId: organization.id,
            name: `Construction Material ${materialIndex + 1}`,
            sku: `MAT-${String(materialIndex + 1).padStart(3, '0')}`,
            unit: materialIndex % 3 === 0 ? 'bags' : materialIndex % 3 === 1 ? 'tons' : 'pieces',
            quantity: 100 + materialIndex * 5,
            reserved: materialIndex % 7,
        });
    }
    const createdMaterials = await Material.insertMany(materials);
    const approvalRequests = [];
    for (let requestIndex = 0; requestIndex < 30; requestIndex++) {
        const project = createdProjects[requestIndex % createdProjects.length];
        const organizationUsers = usersByOrganization.get(project.organizationId.toString()) ?? [];
        const engineers = organizationUsers.filter((user) => user.role === 'SITE_ENGINEER');
        const engineer = engineers[Math.floor(requestIndex / createdProjects.length) % engineers.length];
        const managers = organizationUsers.filter((user) => user.role === 'PROJECT_MANAGER');
        const reviewer = managers[requestIndex % managers.length];
        const organizationMaterials = createdMaterials.filter((item) => item.organizationId.toString() === project.organizationId.toString());
        const material = organizationMaterials[Math.floor(requestIndex / 3) % organizationMaterials.length];
        const status = requestIndex % 3 === 0 ? 'APPROVED' : requestIndex % 3 === 1 ? 'REJECTED' : 'PENDING';
        if (!engineer || !reviewer || !material)
            continue;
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
        });
    }
    await MaterialRequest.insertMany(approvalRequests);
    await Promise.all(createdMaterials.map(async (material) => {
        const reserved = approvalRequests
            .filter((request) => request.status === 'APPROVED'
            && request.materialId.toString() === material.id)
            .reduce((total, request) => total + request.quantity, 0);
        await Material.updateOne({ _id: material.id }, { $set: { reserved } });
    }));
    await Expense.insertMany(createdProjects.flatMap((project, projectIndex) => {
        const amounts = [18000 + projectIndex * 1200, 7200 + projectIndex * 500];
        return amounts.map((amount, expenseIndex) => ({
            organizationId: project.organizationId,
            projectId: project.id,
            description: expenseIndex === 0 ? 'Site material delivery' : 'Equipment rental',
            type: expenseIndex === 0 ? 'MATERIAL' : 'EQUIPMENT',
            amount,
            expenseDate: new Date(2026, 10, 4 + expenseIndex * 10),
            idempotencyKey: `seed-expense-${project.id}-${expenseIndex}`,
        }));
    }));
    console.log('Demo data seeded successfully.');
    console.log(`Organizations: ${organizations.length}`);
    console.log(`Users: ${createdUsers.length}`);
    console.log(`Projects: ${createdProjects.length}`);
    console.log(`Tasks: 100`);
    console.log(`Contractors: ${createdContractors.length}`);
    console.log(`Materials: ${createdMaterials.length}`);
    console.log(`Approval requests: ${approvalRequests.length}`);
    await mongoose.disconnect();
}
seed().catch(async (error) => {
    console.error('Seeding failed:', error);
    await mongoose.disconnect();
    process.exit(1);
});
