import React, { createContext, useContext, useEffect, useState } from 'react';
import { io, Socket } from 'socket.io-client';
import { useAuth } from './AuthContext';

interface SocketContextProps {
  socket: Socket | null;
  isConnected: boolean;
}

const SocketContext = createContext<SocketContextProps>({
  socket: null,
  isConnected: false,
});

export const useSocket = () => useContext(SocketContext);

export const SocketProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const [socket, setSocket] = useState<Socket | null>(null);
  const [isConnected, setIsConnected] = useState(false);

  useEffect(() => {
    // Only connect if the user is authenticated
    if (!user) {
      if (socket) {
        socket.disconnect();
        setSocket(null);
        setIsConnected(false);
      }
      return;
    }

    const SOCKET_URL = import.meta.env.VITE_SOCKET_URL || 'http://localhost:3000';
    const socketInstance = io(SOCKET_URL, {
      withCredentials: true,
      autoConnect: true,
    });

    socketInstance.on('connect', () => {
      console.log('🔌 Connected to Socket.IO Server');
      setIsConnected(true);

      // Join the department-specific room
      if (user.departmentId) {
        socketInstance.emit('join:department', user.departmentId);
      }
      // Join the user-specific room
      if (user.id) {
        socketInstance.emit('join:user', user.id);
      }
    });

    socketInstance.on('disconnect', () => {
      console.log('❌ Disconnected from Socket.IO Server');
      setIsConnected(false);
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
    };
  }, [user]);

  // Keep room registration in sync if user.departmentId or user.id changes
  useEffect(() => {
    if (socket && isConnected) {
      if (user?.departmentId) {
        socket.emit('join:department', user.departmentId);
      }
      if (user?.id) {
        socket.emit('join:user', user.id);
      }
    }
  }, [socket, isConnected, user?.departmentId, user?.id]);

  return (
    <SocketContext.Provider value={{ socket, isConnected }}>
      {children}
    </SocketContext.Provider>
  );
};
