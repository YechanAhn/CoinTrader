import express from 'express';
import cors from 'cors';
import { config, validateConfig } from './config';
import { db } from './database';
import { logger } from './utils/logger';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
import webhookRoutes from './routes/webhook';
import dashboardRoutes from './routes/dashboard';
import { pnlService } from './services/pnlService';
import cron from 'node-cron';

// Validate configuration
validateConfig();

// Create Express app
const app = express();

// Middleware
app.use(cors());
app.use(express.json());
app.use(requestLogger);

// Routes
app.use('/webhook', webhookRoutes);
app.use('/dashboard', dashboardRoutes);

// Health check
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    name: 'CoinTrader API',
    version: '1.0.0',
    description: 'Automated crypto trading system',
  });
});

// Error handler (must be last)
app.use(errorHandler);

// Scheduled tasks
// Update positions every 5 minutes
cron.schedule('*/5 * * * *', async () => {
  logger.info('Running scheduled task: Update positions');
  try {
    await pnlService.updateAllPositions();
    await pnlService.getExchangeRate();
  } catch (error) {
    logger.error('Failed to update positions', { error });
  }
});

// Start server
async function startServer() {
  try {
    // Connect to database
    await db.connect();
    logger.info('Database connection established');

    // Start Express server
    app.listen(config.port, () => {
      logger.info(`Server started on port ${config.port}`);
      logger.info(`Environment: ${config.nodeEnv}`);
      logger.info(`Trading enabled: ${config.trading.enableTrading}`);
    });
  } catch (error) {
    logger.error('Failed to start server', { error });
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  await db.close();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully');
  await db.close();
  process.exit(0);
});

// Start the server
startServer();
