/**
 * CarbonQuest Express Application Entry Point
 * Milestone 4 - Backend & Database
 */

import express, { Request, Response } from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import config from './config/env';
import healthRouter from './routes/health.routes';
import activityRouter from './routes/activity.routes';
import authRouter from './routes/auth.routes';
import verificationRouter from './routes/verification.routes';
import adminRouter from './routes/admin.routes';
import verifierRequestRouter from './routes/verifier-request.routes';
import uploadRouter from './routes/upload.routes';
import { errorHandler } from './middleware/errorHandler';
import prisma from './db/prisma';

const app = express();

// Middleware
app.use(
  cors({
    origin: config.corsOrigin,
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

// Body parsers with support for photo evidence payloads
app.use(express.json({ limit: '15mb' }));
app.use(express.urlencoded({ extended: true, limit: '15mb' }));

// Request logger in dev
if (config.nodeEnv === 'development') {
  app.use((req, _res, next) => {
    console.log(`[API] ${req.method} ${req.url}`);
    next();
  });
}

// API Information route
app.get('/api', (_req: Request, res: Response) => {
  res.json({
    name: 'CarbonQuest Backend API',
    status: 'online',
    version: '1.0.0',
    documentation: {
      health: 'GET /api/health',
      auth: {
        register: 'POST /api/auth/register',
        login: 'POST /api/auth/login',
        me: 'GET /api/auth/me',
      },
      activities: 'GET /api/activities',
      createActivity: 'POST /api/activities',
      getActivity: 'GET /api/activities/:id',
      getUserActivities: 'GET /api/activities/user/:userId',
      updateActivity: 'PUT /api/activities/:id',
      verification: {
        stats: 'GET /api/verification/stats [VERIFIER]',
        pending: 'GET /api/verification/pending [VERIFIER]',
        detail: 'GET /api/verification/activities/:id [VERIFIER]',
        approve: 'POST /api/verification/activities/:id/approve [VERIFIER]',
        reject: 'POST /api/verification/activities/:id/reject [VERIFIER]',
        retryBlockchain: 'POST /api/verification/activities/:id/retry-blockchain [VERIFIER]',
        blockchainStatus: 'GET /api/verification/blockchain/status [VERIFIER]',
      },
      uploadEvidence: 'POST /api/upload/evidence [AUTH]',
    },
  });
});

// Mount Routes
app.use('/api/health', healthRouter);
app.use('/api/auth', authRouter);
app.use('/api/activities', activityRouter);
app.use('/api/verification', verificationRouter);
app.use('/api/admin', adminRouter);
app.use('/api', verifierRequestRouter);
app.use('/api/upload', uploadRouter);

// 404 Handler for undefined API routes
app.use('/api/*', (req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    error: {
      code: 'ROUTE_NOT_FOUND',
      message: `Endpoint ${req.method} ${req.originalUrl} does not exist`,
    },
  });
});

// Static Web Distribution (Exported React Native Web App)
const distPath = path.resolve(__dirname, '../../dist');
if (fs.existsSync(distPath)) {
  console.log(`📦 Serving frontend web build from: ${distPath}`);
  app.use(express.static(distPath));

  // SPA fallback for non-API web routes
  app.get('*', (req: Request, res: Response, next) => {
    if (req.path.startsWith('/api')) {
      return next();
    }
    const indexPath = path.join(distPath, 'index.html');
    if (fs.existsSync(indexPath)) {
      res.sendFile(indexPath);
    } else {
      next();
    }
  });
}

// Global Error Handler
app.use(errorHandler);

// Export app for serverless deployment & integration testing
export { app };
export default app;

// Start server if not running in a serverless environment (e.g. Vercel)
if (process.env.VERCEL !== '1') {
  const server = app.listen(config.port, config.host, () => {
    console.log(`===============================================`);
    console.log(`🌿 CarbonQuest API Server`);
    console.log(`🚀 Running at: http://${config.host}:${config.port}`);
    console.log(`🩺 Health check: http://${config.host}:${config.port}/api/health`);
    console.log(`📦 Database: PostgreSQL (Prisma ORM)`);
    console.log(`===============================================`);
  });

  // Graceful shutdown
  const handleShutdown = async () => {
    console.log('\nShutting down server gracefully...');
    server.close(async () => {
      await prisma.$disconnect();
      console.log('Database disconnected. Process exited.');
      process.exit(0);
    });
  };

  process.on('SIGTERM', handleShutdown);
  process.on('SIGINT', handleShutdown);
}

