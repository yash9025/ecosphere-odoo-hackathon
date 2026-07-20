import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import cookieParser from 'cookie-parser';
import { createServer } from 'http';
import { env } from './config/env';
import { errorHandler } from './middleware/errorHandler';
import { successResponse } from './utils/responseFormat';
import { initSocket } from './sockets/socket';

import authRoutes from './routes/auth.routes';
import userRoutes from './routes/user.routes';
import carbonRoutes from './routes/carbon.routes';
import masterRoutes from './routes/master.routes';
import socialRoutes from './routes/social.routes';
import governanceRoutes from './routes/governance.routes';
import gamificationRoutes from './routes/gamification.routes';
import dashboardRoutes from './routes/dashboard.routes';
import webhookRoutes from './routes/webhook.routes';
import simulatorRoutes from './routes/simulator.routes';
import reportsRoutes from './routes/reports.routes';
import employeeRoutes from './routes/employee.routes';
import { startComplianceCron } from './jobs/compliance.job';

const app = express();
const httpServer = createServer(app);

// Initialize Socket.IO
initSocket(httpServer);

app.use(cors({
  origin: ['http://localhost:5173', 'https://ecosphere-odoo-hackathon-frontend.onrender.com'], // Adjust this for production
  credentials: true
}));
app.use(express.json());
app.use(cookieParser());
app.use(morgan('dev'));

app.get('/health', (req, res) => {
  res.status(200).json(successResponse({ status: 'UP', timestamp: new Date() }));
});

app.use('/api/auth', authRoutes);
app.use('/api/users', userRoutes);
app.use('/api/carbon-transactions', carbonRoutes);
app.use('/api/social', socialRoutes);
app.use('/api', masterRoutes);
app.use('/api/governance', governanceRoutes);
app.use('/api/gamification', gamificationRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/webhooks', webhookRoutes);
app.use('/api/simulator', simulatorRoutes);
app.use('/api/reports', reportsRoutes);
app.use('/api/employees', employeeRoutes);

app.use(errorHandler);

const PORT = env.PORT || 3000;

// Start automated jobs
startComplianceCron();

httpServer.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});
