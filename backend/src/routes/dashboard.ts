import { Router, Request, Response } from 'express';
import { db } from '../database';
import { pnlService } from '../services/pnlService';
import { binanceClient } from '../exchanges/binance';
import { upbitClient } from '../exchanges/upbit';
import { logger } from '../utils/logger';
import { DashboardStats } from '../types';

const router = Router();

/**
 * GET /dashboard/stats
 * Get overall dashboard statistics
 */
router.get('/stats', async (req: Request, res: Response) => {
  try {
    // Update all positions first
    await pnlService.updateAllPositions();

    // Get total P&L
    const pnl = await pnlService.getTotalPnL();

    // Get total value in KRW
    const balancesResult = await db.query(`
      SELECT COALESCE(SUM(total_value_krw), 0) as total_value_krw
      FROM balances
      WHERE timestamp >= NOW() - INTERVAL '1 hour'
    `);

    // Get today's P&L
    const todayPnlResult = await db.query(`
      SELECT COALESCE(SUM(
        CASE
          WHEN side = 'sell' THEN (price - entry_price) * quantity - fee
          ELSE 0
        END
      ), 0) as today_pnl
      FROM (
        SELECT
          t.*,
          (
            SELECT AVG(price)
            FROM trades t2
            WHERE t2.symbol = t.symbol
              AND t2.exchange = t.exchange
              AND t2.side = 'buy'
              AND t2.timestamp < t.timestamp
              AND t2.status = 'filled'
          ) as entry_price
        FROM trades t
        WHERE status = 'filled'
          AND DATE(timestamp) = CURRENT_DATE
      ) as subquery
    `);

    // Get open positions count
    const openPositionsResult = await db.query(`
      SELECT COUNT(*) as count
      FROM positions
      WHERE is_closed = FALSE
    `);

    // Get total trades count
    const totalTradesResult = await db.query(`
      SELECT COUNT(*) as count
      FROM trades
      WHERE status = 'filled'
    `);

    // Get win rate
    const winRateResult = await db.query(`
      SELECT
        COALESCE(
          COUNT(CASE WHEN pnl > 0 THEN 1 END) * 100.0 / NULLIF(COUNT(*), 0),
          0
        ) as win_rate
      FROM (
        SELECT
          (price - entry_price) * quantity - fee as pnl
        FROM (
          SELECT
            t.*,
            (
              SELECT AVG(price)
              FROM trades t2
              WHERE t2.symbol = t.symbol
                AND t2.exchange = t.exchange
                AND t2.side = 'buy'
                AND t2.timestamp < t.timestamp
                AND t2.status = 'filled'
            ) as entry_price
          FROM trades t
          WHERE status = 'filled' AND side = 'sell'
        ) as sell_trades
      ) as pnl_data
    `);

    const totalValue = parseFloat(balancesResult.rows[0]?.total_value_krw || '0');
    const totalPnlPercent = totalValue > 0 ? (pnl.total_pnl / totalValue) * 100 : 0;

    const stats: DashboardStats = {
      total_value_krw: totalValue,
      total_pnl: pnl.total_pnl,
      total_pnl_percent: totalPnlPercent,
      today_pnl: parseFloat(todayPnlResult.rows[0]?.today_pnl || '0'),
      open_positions: parseInt(openPositionsResult.rows[0]?.count || '0', 10),
      total_trades: parseInt(totalTradesResult.rows[0]?.count || '0', 10),
      win_rate: parseFloat(winRateResult.rows[0]?.win_rate || '0'),
    };

    res.json(stats);
  } catch (error) {
    logger.error('Failed to get dashboard stats', { error });
    res.status(500).json({ error: 'Failed to get dashboard stats' });
  }
});

/**
 * GET /dashboard/positions
 * Get all positions (open and closed)
 */
router.get('/positions', async (req: Request, res: Response) => {
  try {
    const { status } = req.query;

    let query = 'SELECT * FROM positions';
    const params: any[] = [];

    if (status === 'open') {
      query += ' WHERE is_closed = FALSE';
    } else if (status === 'closed') {
      query += ' WHERE is_closed = TRUE';
    }

    query += ' ORDER BY opened_at DESC';

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (error) {
    logger.error('Failed to get positions', { error });
    res.status(500).json({ error: 'Failed to get positions' });
  }
});

/**
 * GET /dashboard/trades
 * Get trade history
 */
router.get('/trades', async (req: Request, res: Response) => {
  try {
    const { exchange, symbol, limit = '100' } = req.query;

    let query = 'SELECT * FROM trades WHERE status = $1';
    const params: any[] = ['filled'];

    if (exchange) {
      params.push(exchange);
      query += ` AND exchange = $${params.length}`;
    }

    if (symbol) {
      params.push(symbol);
      query += ` AND symbol = $${params.length}`;
    }

    query += ' ORDER BY timestamp DESC';

    params.push(parseInt(limit as string, 10));
    query += ` LIMIT $${params.length}`;

    const result = await db.query(query, params);
    res.json(result.rows);
  } catch (error) {
    logger.error('Failed to get trades', { error });
    res.status(500).json({ error: 'Failed to get trades' });
  }
});

/**
 * GET /dashboard/pnl/daily
 * Get daily P&L history
 */
router.get('/pnl/daily', async (req: Request, res: Response) => {
  try {
    const { days = '30' } = req.query;
    const dailyPnl = await pnlService.getDailyPnL(parseInt(days as string, 10));
    res.json(dailyPnl);
  } catch (error) {
    logger.error('Failed to get daily P&L', { error });
    res.status(500).json({ error: 'Failed to get daily P&L' });
  }
});

/**
 * GET /dashboard/pnl/by-exchange
 * Get P&L by exchange
 */
router.get('/pnl/by-exchange', async (req: Request, res: Response) => {
  try {
    const binancePnl = await pnlService.getPnLByExchange('binance');
    const upbitPnl = await pnlService.getPnLByExchange('upbit');

    res.json({
      binance: binancePnl,
      upbit: upbitPnl,
    });
  } catch (error) {
    logger.error('Failed to get P&L by exchange', { error });
    res.status(500).json({ error: 'Failed to get P&L by exchange' });
  }
});

/**
 * GET /dashboard/pnl/by-strategy
 * Get P&L by strategy
 */
router.get('/pnl/by-strategy', async (req: Request, res: Response) => {
  try {
    const strategyPnl = await pnlService.getPnLByStrategy();
    res.json(strategyPnl);
  } catch (error) {
    logger.error('Failed to get P&L by strategy', { error });
    res.status(500).json({ error: 'Failed to get P&L by strategy' });
  }
});

/**
 * GET /dashboard/balances
 * Get current balances from exchanges
 */
router.get('/balances', async (req: Request, res: Response) => {
  try {
    const [binanceBalances, upbitBalances] = await Promise.all([
      binanceClient.getBalances(),
      upbitClient.getBalances(),
    ]);

    // Get exchange rate
    const exchangeRate = await pnlService.getExchangeRate();

    // Calculate total values in KRW
    const binanceTotal = binanceBalances.reduce((sum, b) => {
      const value = (parseFloat(b.free) + parseFloat(b.locked)) * exchangeRate;
      return sum + value;
    }, 0);

    const upbitTotal = upbitBalances.reduce((sum, b) => {
      const value = parseFloat(b.balance) + parseFloat(b.locked);
      return sum + value;
    }, 0);

    res.json({
      binance: {
        balances: binanceBalances,
        total_value_krw: binanceTotal,
      },
      upbit: {
        balances: upbitBalances,
        total_value_krw: upbitTotal,
      },
      total_value_krw: binanceTotal + upbitTotal,
      exchange_rate: exchangeRate,
    });
  } catch (error) {
    logger.error('Failed to get balances', { error });
    res.status(500).json({ error: 'Failed to get balances' });
  }
});

/**
 * GET /dashboard/signals
 * Get recent signals
 */
router.get('/signals', async (req: Request, res: Response) => {
  try {
    const { limit = '50' } = req.query;

    const result = await db.query(
      `SELECT * FROM signals ORDER BY received_at DESC LIMIT $1`,
      [parseInt(limit as string, 10)]
    );

    res.json(result.rows);
  } catch (error) {
    logger.error('Failed to get signals', { error });
    res.status(500).json({ error: 'Failed to get signals' });
  }
});

export default router;
