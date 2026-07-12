import { Request, Response, NextFunction } from 'express';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { prisma } from '../config/db';
import { env } from '../config/env';
import { signupSchema, loginSchema } from '../validations/auth.schema';
import { successResponse, errorResponse } from '../utils/responseFormat';
import { Role } from '@prisma/client';

export const signup = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const validatedData = signupSchema.parse(req.body);
    
    const existingUser = await prisma.user.findUnique({ where: { email: validatedData.email } });
    if (existingUser) {
      return res.status(409).json(errorResponse('User with this email already exists'));
    }

    const passwordHash = await bcrypt.hash(validatedData.password, 10);

    const user = await prisma.user.create({
      data: {
        name: validatedData.name,
        email: validatedData.email,
        passwordHash,
        role: Role.Employee, // Forces 'Employee' role strictly
      },
    });

    return res.status(201).json(successResponse({ id: user.id, name: user.name, email: user.email, role: user.role }));
  } catch (error) {
    next(error);
  }
};

export const login = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { email, password } = loginSchema.parse(req.body);

    const user = await prisma.user.findUnique({ where: { email } });
    if (!user) {
      return res.status(401).json(errorResponse('Invalid email or password'));
    }

    const isMatch = await bcrypt.compare(password, user.passwordHash);
    if (!isMatch) {
      return res.status(401).json(errorResponse('Invalid email or password'));
    }

    const payload = { userId: user.id, role: user.role, departmentId: user.departmentId };
    
    const accessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });
    const refreshToken = jwt.sign(payload, env.JWT_REFRESH_SECRET, { expiresIn: '7d' });

    res.cookie('refreshToken', refreshToken, {
      httpOnly: true,
      secure: env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(200).json(successResponse({ accessToken, user: { id: user.id, name: user.name, email: user.email, role: user.role, departmentId: user.departmentId } }));
  } catch (error) {
    next(error);
  }
};

export const refresh = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const { refreshToken } = req.cookies;
    
    if (!refreshToken) {
      return res.status(401).json(errorResponse('No refresh token provided'));
    }

    try {
      const decoded = jwt.verify(refreshToken, env.JWT_REFRESH_SECRET) as { userId: string; role: Role };
      
      const user = await prisma.user.findUnique({ where: { id: decoded.userId } });
      if (!user) {
        return res.status(401).json(errorResponse('User no longer exists'));
      }

      const payload = { userId: user.id, role: user.role, departmentId: user.departmentId };
      const newAccessToken = jwt.sign(payload, env.JWT_ACCESS_SECRET, { expiresIn: '15m' });

      return res.status(200).json(successResponse({ accessToken: newAccessToken }));
    } catch (jwtError) {
      return res.status(401).json(errorResponse('Invalid or expired refresh token'));
    }
  } catch (error) {
    next(error);
  }
};

export const logout = (req: Request, res: Response) => {
  res.clearCookie('refreshToken');
  return res.status(200).json(successResponse({ message: 'Logged out successfully' }));
};
