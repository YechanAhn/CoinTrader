import { Router, Request, Response } from 'express';
import { tradingService } from '../services/tradingService';
import { logger } from '../utils/logger';
import { config } from '../config';
import { TradingViewSignal } from '../types';

const router = Router();

/**
 * Middleware to verify webhook secret
 */
function verifyWebhookSecret(req: Request, res: Response, next: Function) {
  const providedSecret = req.headers['x-webhook-secret'] || req.body.secret;

  if (providedSecret !== config.webhook.secret) {
    logger.warn('Invalid webhook secret', { ip: req.ip });
    return res.status(401).json({ error: 'Unauthorized' });
  }

  next();
}

/**
 * POST /webhook/tradingview
 * Receive trading signals from TradingView
 */
router.post('/tradingview', verifyWebhookSecret, async (req: Request, res: Response) => {
  try {
    const signal: TradingViewSignal = req.body;

    logger.info('Received TradingView signal', { signal });

    // Validate signal
    if (!signal.exchange || !signal.symbol || !signal.action) {
      return res.status(400).json({
        error: 'Invalid signal',
        message: 'Missing required fields: exchange, symbol, action',
      });
    }

    // Execute trade asynchronously
    tradingService
      .executeTrade(signal)
      .then((trade) => {
        logger.info('Trade executed successfully', { trade });
      })
      .catch((error) => {
        logger.error('Failed to execute trade', { error, signal });
      });

    // Return immediate response
    res.status(200).json({
      message: 'Signal received and queued for execution',
      signal,
    });
  } catch (error) {
    logger.error('Webhook error', { error });
    res.status(500).json({
      error: 'Internal server error',
      message: error instanceof Error ? error.message : 'Unknown error',
    });
  }
});

/**
 * GET /webhook/test
 * Test webhook endpoint
 */
router.get('/test', (req: Request, res: Response) => {
  res.json({
    message: 'Webhook endpoint is working',
    timestamp: new Date().toISOString(),
  });
});

export default router;
