import cors from 'cors';
import express from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { authRouter } from './routes/auth.routes.js';
import { projectRouter } from './routes/project.routes.js';
import { taskRouter } from './routes/task.routes.js';
import { dashboardRouter } from './routes/dashboard.routes.js';
import { contractorRouter } from './routes/contractor.routes.js';
import { inventoryRouter } from './routes/inventory.routes.js';
import { expenseRouter } from './routes/expense.routes.js';
import { documentRouter } from './routes/document.routes.js';
import { notificationRouter } from './routes/notification.routes.js';
import errorHandler from './middleware/errorHandler.middleware.js';
import notFound from './middleware/notFound.middleware.js';
import { organizationRouter } from './routes/organization.routes.js';
export function createApp() {
    const app = express();
    app.use(helmet());
    app.use(cors({
        origin: env.CLIENT_URL,
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    }));
    app.use(morgan(env.NODE_ENV === 'test' ? 'tiny' : 'dev'));
    app.use(express.json({ limit: '10mb' }));
    app.use('/api/auth', rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: env.NODE_ENV === 'test' ? 1000 : 100,
        standardHeaders: 'draft-8',
        legacyHeaders: false,
    }));
    app.get('/api/health', (_req, res) => {
        res.status(200).json({
            status: 'ok',
            service: 'rockfort-backend',
            timestamp: new Date().toISOString(),
        });
    });
    app.use('/api/auth', authRouter);
    app.use('/api/projects', projectRouter);
    app.use('/api/tasks', taskRouter);
    app.use('/api/dashboard', dashboardRouter);
    app.use('/api/contractors', contractorRouter);
    app.use('/api/inventory', inventoryRouter);
    app.use('/api/expenses', expenseRouter);
    app.use('/api/documents', documentRouter);
    app.use('/api/notifications', notificationRouter);
    app.use('/api/organizations', organizationRouter);
    app.use(notFound);
    app.use(errorHandler);
    return app;
}
