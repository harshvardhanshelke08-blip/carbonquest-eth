/**
 * CarbonQuest — Vercel Serverless API Handler
 * Routes all /api/* requests to the Express application.
 *
 * IMPORTANT: Vercel runs this in a Node.js serverless environment.
 * process.env variables are injected at runtime from Vercel project settings.
 */

// Polyfill environment before anything else loads
process.env.VERCEL = '1';

import app from '../backend/src/index';

export default app;
