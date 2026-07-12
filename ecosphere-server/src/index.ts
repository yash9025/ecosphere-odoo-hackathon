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

const app = express();
const httpServer = createServer(app);

// Initialize Socket.IO
initSocket(httpServer);

app.use(cors({
  origin: 'http://localhost:5173', // Adjust this for production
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
app.use('/api', masterRoutes);

app.use(errorHandler);

const PORT = env.PORT || 3000;

httpServer.listen(PORT, () => {
  console.log(`🚀 Server is running on port ${PORT}`);
});
