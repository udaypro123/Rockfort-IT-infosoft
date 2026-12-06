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
        const projectManager = organizationUsers.find((user) => user.role === 'PROJECT_MANAGER');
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
                    name: 'Planning',
                    milestones: [{ name: 'Initial approval', status: 'PENDING' }],
                },
            ],
        });
    }
    const createdProjects = await Project.insertMany(projects);
    const contractorProfiles = [];
    await Contractor.collection.dropIndex('userId_1').catch((error) => {
        if (!(error instanceof Error) || !error.message.includes('IndexNotFound')) {
            return;
        }
    });
    for (let contractorIndex = 0; contractorIndex < 20; contractorIndex++) {
        const organization = organizations[contractorIndex % organizations.length];
        const organizationUsers = usersByOrganization.get(organization.id) ?? [];
        const contractorUsers = organizationUsers.filter((user) => user.role === 'CONTRACTOR');
        const contractorUser = contractorUsers[Math.floor(contractorIndex / organizations.length) % contractorUsers.length];
        if (!contractorUser)
            continue;
        const assignedProject = createdProjects.find((project) => project.organizationId.toString() === organization.id);
        if (!assignedProject)
            continue;
        contractorProfiles.push({
            organizationId: organization.id,
            userId: contractorUser.id,
            companyName: `Contractor Company ${contractorIndex + 1}`,
            specialization: contractorIndex % 2 === 0 ? 'Civil Works' : 'Mechanical Works',
            contactPhone: `+1-555-${String(contractorIndex).padStart(4, '0')}`,
            agreedCosts: [{ projectId: assignedProject.id, amount: 50000 + contractorIndex * 1000 }],
            assignedProjects: [assignedProject.id],
            workAssignments: ['Foundation', 'Structural work'],
            progress: [],
            invoices: [],
        });
    }
    const createdContractors = await Contractor.insertMany(contractorProfiles);
    void superAdmin;
    const tasks = [];
    for (let taskIndex = 0; taskIndex < 100; taskIndex++) {
        const project = createdProjects[taskIndex % createdProjects.length];
        const organizationUsers = usersByOrganization.get(project.organizationId.toString()) ?? [];
        const assignee = organizationUsers.find((user) => user.role === 'SITE_ENGINEER');
        tasks.push({
            organizationId: project.organizationId,
            projectId: project.id,
            title: `Construction Task ${taskIndex + 1}`,
            description: `Seeded task ${taskIndex + 1} for ${project.name}`,
            priority: ['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'][taskIndex % 4],
            deadline: new Date(2026, 8, 1 + (taskIndex % 28)),
            assignees: assignee ? [assignee.id] : [],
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
        const engineer = organizationUsers.find((user) => user.role === 'SITE_ENGINEER');
        const material = createdMaterials.find((item) => item.organizationId.toString() === project.organizationId.toString());
        if (!engineer || !material)
            continue;
        approvalRequests.push({
            organizationId: project.organizationId,
            projectId: project.id,
            engineerId: engineer.id,
            materialId: material.id,
            quantity: 5 + (requestIndex % 10),
            status: requestIndex % 3 === 0 ? 'APPROVED' : requestIndex % 3 === 1 ? 'REJECTED' : 'PENDING',
            idempotencyKey: `seed-request-${requestIndex + 1}`,
            approvalHistory: [],
        });
    }
    await MaterialRequest.insertMany(approvalRequests);
    void createdContractors;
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
