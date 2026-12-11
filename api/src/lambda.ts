import serverless from 'serverless-http';
import { app } from './app.js';

/**
 * AWS Lambda entry point: the same Express app wrapped by serverless-http.
 * API Gateway marks multipart/form-data as a binary media type, so upload
 * bodies arrive base64-encoded; serverless-http decodes them before Express
 * sees the request. JSON responses stay plain text.
 */
export const handler = serverless(app);
