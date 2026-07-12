import { Request, Response } from 'express';
import { spawn, ChildProcess } from 'child_process';
import { successResponse, errorResponse } from '../utils/responseFormat';

let simulatorProcess: ChildProcess | null = null;

export const startSimulator = (req: Request, res: Response): void => {
  if (simulatorProcess && !simulatorProcess.killed) {
    res.status(400).json(errorResponse('Simulator is already running.'));
    return;
  }

  try {
    // Determine the exact command based on OS platform if necessary, 
    // but npm run simulate relies on package.json which we just set up.
    simulatorProcess = spawn('npm', ['run', 'simulate'], {
      cwd: process.cwd(),
      stdio: 'inherit', // pipe logs directly to the server's stdout for visibility
      shell: true
    });

    simulatorProcess.on('error', (err) => {
      console.error('Failed to start simulator process:', err);
      simulatorProcess = null;
    });

    simulatorProcess.on('exit', (code) => {
      console.log(`Simulator process exited with code ${code}`);
      simulatorProcess = null;
    });

    res.status(200).json(successResponse({ status: 'started' }));
  } catch (error: any) {
    res.status(500).json(errorResponse(error.message));
  }
};

export const stopSimulator = (req: Request, res: Response): void => {
  if (!simulatorProcess || simulatorProcess.killed) {
    res.status(400).json(errorResponse('Simulator is not currently running.'));
    return;
  }

  try {
    simulatorProcess.kill('SIGTERM');
    simulatorProcess = null;
    res.status(200).json(successResponse({ status: 'stopped' }));
  } catch (error: any) {
    res.status(500).json(errorResponse(error.message));
  }
};

export const getSimulatorStatus = (req: Request, res: Response): void => {
  const isRunning = simulatorProcess !== null && !simulatorProcess.killed;
  res.status(200).json(successResponse({ isRunning }));
};
