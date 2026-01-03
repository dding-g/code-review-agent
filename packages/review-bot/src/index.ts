import 'dotenv/config';
import express from 'express';
import { config } from './config.js';

const app = express();

app.use(express.json());

// Health check endpoint
app.get('/health', (_req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// GitHub webhook endpoint - to be implemented
app.post('/webhook/github', (_req, res) => {
  // TODO: Implement webhook handler
  res.status(200).json({ received: true });
});

// Error handling middleware
app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  console.error('Error:', err.message);
  res.status(500).json({ error: 'Internal server error' });
});

app.listen(config.port, () => {
  console.log(`Review bot server running on port ${config.port}`);
});
