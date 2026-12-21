import 'dotenv/config';
import express from 'express';
import {
  applyCorsAndSecurityHeaders,
  FAST_VISION_MODEL,
  handleAgriBot,
  handleAnalyzePlant,
  handleHealth,
  handleTranslateReport,
} from './_lib/agriHandlers.js';

export { FAST_VISION_MODEL };

export function createApiApp(): express.Express {
  const app = express();
  app.disable('x-powered-by');

  app.use((req, res, next) => {
    if (applyCorsAndSecurityHeaders(req, res)) {
      return;
    }
    next();
  });

  app.get('/api/health', (req, res) => {
    void handleHealth(req, res);
  });

  app.post('/api/analyze-plant', (req, res) => {
    void handleAnalyzePlant(req, res);
  });

  app.post('/api/translate-report', (req, res) => {
    void handleTranslateReport(req, res);
  });

  app.post('/api/agribot', (req, res) => {
    void handleAgriBot(req, res);
  });

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  return app;
}
