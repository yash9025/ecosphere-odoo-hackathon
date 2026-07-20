import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { Client } from 'pg';
import { env } from '../config/env';
import { calculateOrgScore } from '../services/scoring.service';

let io: Server;

const startDatabaseListener = async () => {
  const pgClient = new Client({
    connectionString: env.DATABASE_URL,
    ssl: env.DATABASE_URL.includes('sslmode=') ? { rejectUnauthorized: false } : undefined,
  });

  const connectAndListen = async () => {
    try {
      await pgClient.connect();
      console.log('🔌 Direct PG client connected for LISTEN/NOTIFY.');
      await pgClient.query('LISTEN department_score_channel');
      
      pgClient.on('notification', async (msg) => {
        if (msg.channel === 'department_score_channel' && msg.payload) {
          console.log('⚡ Received DB score update notification:', msg.payload);
          try {
            const data = JSON.parse(msg.payload);
            
            // Recalculate org score
            const orgScore = await calculateOrgScore();
            
            // Broadcast live-update to the 'dashboard' room
            if (io) {
              io.to('dashboard').emit('score:live-update', {
                scoreUpdate: data,
                orgScore,
                timestamp: new Date()
              });
              console.log('📢 Broadcasted score:live-update via Socket.IO');
            }
          } catch (err) {
            console.error('Error handling score notification:', err);
          }
        }
      });
    } catch (error) {
      console.error('❌ Direct PG client failed to connect or listen:', error);
      console.log('🔄 Reconnecting pg client in 5 seconds...');
      setTimeout(connectAndListen, 5000);
    }
  };

  pgClient.on('error', (err) => {
    console.error('pgClient error:', err);
    console.log('🔄 Reconnecting pg client in 5 seconds due to error...');
    setTimeout(connectAndListen, 5000);
  });

  await connectAndListen();
};

export const initSocket = (server: HttpServer) => {
  io = new Server(server, {
    cors: {
      origin: ['http://localhost:5173', 'https://ecosphere-odoo-hackathon-frontend.onrender.com'], // Vite client dev port
      credentials: true
    }
  });

  io.on('connection', (socket) => {
    console.log(`🔌 Client connected: ${socket.id}`);

    // Join department room to filter messages
    socket.on('join:department', (departmentId: string) => {
      socket.join(departmentId);
      console.log(`🏢 Socket ${socket.id} joined department: ${departmentId}`);
    });

    // Join user room to filter user-specific notifications (like badge unlocks)
    socket.on('join:user', (userId: string) => {
      socket.join(`user:${userId}`);
      console.log(`👤 Socket ${socket.id} joined user: ${userId}`);
    });

    // Join dashboard room for real-time scores
    socket.on('join:dashboard', () => {
      socket.join('dashboard');
      console.log(`📊 Socket ${socket.id} joined dashboard room`);
    });

    socket.on('disconnect', () => {
      console.log(`❌ Client disconnected: ${socket.id}`);
    });
  });

  // Start the database change listener in the background
  startDatabaseListener();

  return io;
};

export const getIO = (): Server => {
  if (!io) {
    throw new Error('Socket.IO is not initialized!');
  }
  return io;
};
