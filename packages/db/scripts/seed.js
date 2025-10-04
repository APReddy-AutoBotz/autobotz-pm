import { config } from 'dotenv';
import { PrismaClient } from '../src/generated';
import { hash } from 'argon2';
// Load environment variables
config();
const prisma = new PrismaClient();
async function main() {
    console.log('🌱 Seeding database...');
    // Create demo organization
    const org = await prisma.organization.upsert({
        where: { id: 'demo-org' },
        update: {},
        create: {
            id: 'demo-org',
            name: 'Demo Organization',
        },
    });
    console.log('✅ Created organization:', org.name);
    // Create demo admin user
    const adminUser = await prisma.user.upsert({
        where: { email: 'admin@demo.com' },
        update: {},
        create: {
            email: 'admin@demo.com',
            passwordHash: await hash('admin123'),
            name: 'Admin User',
            role: 'ADMIN',
            orgId: org.id,
        },
    });
    console.log('✅ Created admin user:', adminUser.email);
    // Create demo member user
    const memberUser = await prisma.user.upsert({
        where: { email: 'member@demo.com' },
        update: {},
        create: {
            email: 'member@demo.com',
            passwordHash: await hash('member123'),
            name: 'Member User',
            role: 'MEMBER',
            orgId: org.id,
        },
    });
    console.log('✅ Created member user:', memberUser.email);
    // Create demo project
    const project = await prisma.project.upsert({
        where: { id: 'demo-project' },
        update: {},
        create: {
            id: 'demo-project',
            name: 'Demo Project',
            description: 'A sample project for testing AutoBotZ PM',
            orgId: org.id,
        },
    });
    console.log('✅ Created project:', project.name);
    // Create demo board
    const board = await prisma.board.upsert({
        where: { id: 'demo-board' },
        update: {},
        create: {
            id: 'demo-board',
            name: 'Demo Board',
            type: 'KANBAN',
            projectId: project.id,
        },
    });
    console.log('✅ Created board:', board.name);
    // Create demo lists
    const todoList = await prisma.list.upsert({
        where: { id: 'todo-list' },
        update: {},
        create: {
            id: 'todo-list',
            name: 'To Do',
            position: 1,
            boardId: board.id,
        },
    });
    const inProgressList = await prisma.list.upsert({
        where: { id: 'in-progress-list' },
        update: {},
        create: {
            id: 'in-progress-list',
            name: 'In Progress',
            position: 2,
            boardId: board.id,
        },
    });
    const doneList = await prisma.list.upsert({
        where: { id: 'done-list' },
        update: {},
        create: {
            id: 'done-list',
            name: 'Done',
            position: 3,
            boardId: board.id,
        },
    });
    console.log('✅ Created lists: To Do, In Progress, Done');
    // Create demo tasks
    const task1 = await prisma.task.upsert({
        where: { id: 'demo-task-1' },
        update: {},
        create: {
            id: 'demo-task-1',
            title: 'Set up project structure',
            description: 'Initialize the project with proper folder structure and configuration',
            status: 'DONE',
            priority: 'HIGH',
            assigneeId: adminUser.id,
            listId: doneList.id,
            position: 1,
        },
    });
    const task2 = await prisma.task.upsert({
        where: { id: 'demo-task-2' },
        update: {},
        create: {
            id: 'demo-task-2',
            title: 'Implement user authentication',
            description: 'Create login and registration functionality with JWT tokens',
            status: 'IN_PROGRESS',
            priority: 'HIGH',
            assigneeId: memberUser.id,
            listId: inProgressList.id,
            position: 1,
        },
    });
    const task3 = await prisma.task.upsert({
        where: { id: 'demo-task-3' },
        update: {},
        create: {
            id: 'demo-task-3',
            title: 'Design database schema',
            description: 'Create comprehensive database schema for all entities',
            status: 'TODO',
            priority: 'MEDIUM',
            assigneeId: adminUser.id,
            listId: todoList.id,
            position: 1,
        },
    });
    console.log('✅ Created demo tasks');
    // Create demo custom field
    const customField = await prisma.customField.upsert({
        where: { id: 'demo-custom-field' },
        update: {},
        create: {
            id: 'demo-custom-field',
            name: 'Story Points',
            type: 'NUMBER',
            orgId: org.id,
        },
    });
    // Add custom value to a task
    await prisma.customValue.upsert({
        where: {
            fieldId_taskId: {
                fieldId: customField.id,
                taskId: task2.id,
            },
        },
        update: {},
        create: {
            value: '5',
            fieldId: customField.id,
            taskId: task2.id,
        },
    });
    console.log('✅ Created custom field and value');
    // Create demo comment
    await prisma.comment.upsert({
        where: { id: 'demo-comment' },
        update: {},
        create: {
            id: 'demo-comment',
            content: 'This task is progressing well. @member@demo.com please update when ready for review.',
            taskId: task2.id,
            authorId: adminUser.id,
        },
    });
    console.log('✅ Created demo comment');
    console.log('🎉 Database seeded successfully!');
    console.log('');
    console.log('Demo credentials:');
    console.log('Admin: admin@demo.com / admin123');
    console.log('Member: member@demo.com / member123');
}
main()
    .catch((e) => {
    console.error('❌ Seeding failed:', e);
    process.exit(1);
})
    .finally(async () => {
    await prisma.$disconnect();
});
//# sourceMappingURL=seed.js.map