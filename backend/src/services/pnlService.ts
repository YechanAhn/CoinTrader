import { db } from '../database';
import { binanceClient } from '../exchanges/binance';
import { upbitClient } from '../exchanges/upbit';
import { logger } from '../utils/logger';
import { PnLCalculation, Position, ExchangeName } from '../types';

export class PnLService {
  /**
   * Calculate P&L for a closed position
   */
  calculatePnL(
    entryPrice: number,
    exitPrice: number,
    quantity: number,
    totalFee: number,
    exchange: ExchangeName
  ): PnLCalculation {
    // Trade P&L
    const tradePnl = (exitPrice - entryPrice) * quantity;

    // Exchange loss (환차손) - only relevant when comparing KRW and USDT
    // For simplicity, we'll assume 0 for same-currency trades
    const exchangeLoss = 0;

    // Net P&L
    const netPnl = tradePnl - totalFee - exchangeLoss;

    // ROI
    const investment = entryPrice * quantity;
    const roi = (netPnl / investment) * 100;

    return {
      trade_pnl: tradePnl,
      fee: totalFee,
      exchange_loss: exchangeLoss,
      net_pnl: netPnl,
      roi,
    };
  }

  /**
   * Calculate unrealized P&L for open positions
   */
  async calculateUnrealizedPnL(position: Position): Promise<number> {
    try {
      // Get current price
      let currentPrice: number;
      if (position.exchange === 'binance') {
        currentPrice = await binanceClient.getPrice(position.symbol);
      } else {
        currentPrice = await upbitClient.getPrice(position.symbol);
      }

      // Update position current price in database
      await db.query(
        `UPDATE positions SET current_price = $1, unrealized_pnl = $2 WHERE id = $3`,
        [
          currentPrice,
          (currentPrice - position.entry_price) * position.quantity - position.total_fee,
          position.id,
        ]
      );

      const unrealizedPnl =
        (currentPrice - position.entry_price) * position.quantity - position.total_fee;

      return unrealizedPnl;
    } catch (error) {
      logger.error('Failed to calculate unrealized P&L', { position, error });
      return 0;
    }
  }

  /**
   * Get total P&L summary
   */
  async getTotalPnL(): Promise<{
    total_realized_pnl: number;
    total_unrealized_pnl: number;
    total_pnl: number;
    total_fees: number;
  }> {
    // Get realized P&L from closed positions
    const realizedResult = await db.query(`
      SELECT COALESCE(SUM(realized_pnl), 0) as total_realized_pnl,
             COALESCE(SUM(total_fee), 0) as total_fees
      FROM positions
      WHERE is_closed = TRUE
    `);

    // Get unrealized P&L from open positions
    const unrealizedResult = await db.query(`
      SELECT COALESCE(SUM(unrealized_pnl), 0) as total_unrealized_pnl
      FROM positions
      WHERE is_closed = FALSE
    `);

    const totalRealizedPnl = parseFloat(realizedResult.rows[0].total_realized_pnl);
    const totalUnrealizedPnl = parseFloat(unrealizedResult.rows[0].total_unrealized_pnl);
    const totalFees = parseFloat(realizedResult.rows[0].total_fees);

    return {
      total_realized_pnl: totalRealizedPnl,
      total_unrealized_pnl: totalUnrealizedPnl,
      total_pnl: totalRealizedPnl + totalUnrealizedPnl,
      total_fees: totalFees,
    };
  }

  /**
   * Get P&L by exchange
   */
  async getPnLByExchange(exchange: ExchangeName): Promise<{
    realized_pnl: number;
    unrealized_pnl: number;
    total_pnl: number;
    total_fees: number;
  }> {
    const realizedResult = await db.query(
      `
      SELECT COALESCE(SUM(realized_pnl), 0) as realized_pnl,
             COALESCE(SUM(total_fee), 0) as total_fees
      FROM positions
      WHERE exchange = $1 AND is_closed = TRUE
    `,
      [exchange]
    );

    const unrealizedResult = await db.query(
      `
      SELECT COALESCE(SUM(unrealized_pnl), 0) as unrealized_pnl
      FROM positions
      WHERE exchange = $1 AND is_closed = FALSE
    `,
      [exchange]
    );

    const realizedPnl = parseFloat(realizedResult.rows[0].realized_pnl);
    const unrealizedPnl = parseFloat(unrealizedResult.rows[0].unrealized_pnl);
    const totalFees = parseFloat(realizedResult.rows[0].total_fees);

    return {
      realized_pnl: realizedPnl,
      unrealized_pnl: unrealizedPnl,
      total_pnl: realizedPnl + unrealizedPnl,
      total_fees: totalFees,
    };
  }

  /**
   * Get P&L by strategy
   */
  async getPnLByStrategy(): Promise<
    Array<{
      strategy_name: string;
      total_pnl: number;
      total_trades: number;
      win_rate: number;
    }>
  > {
    const result = await db.query(`
      SELECT
        strategy_name,
        COUNT(*) as total_trades,
        COALESCE(SUM(
          CASE
            WHEN side = 'sell' THEN (price - (
              SELECT AVG(price)
              FROM trades t2
              WHERE t2.symbol = t1.symbol
                AND t2.side = 'buy'
                AND t2.timestamp < t1.timestamp
            )) * quantity - fee
            ELSE 0
          END
        ), 0) as total_pnl,
        COALESCE(
          SUM(CASE
            WHEN side = 'sell' AND price > (
              SELECT AVG(price)
              FROM trades t2
              WHERE t2.symbol = t1.symbol
                AND t2.side = 'buy'
                AND t2.timestamp < t1.timestamp
            ) THEN 1
            ELSE 0
          END) * 100.0 / NULLIF(SUM(CASE WHEN side = 'sell' THEN 1 ELSE 0 END), 0),
          0
        ) as win_rate
      FROM trades t1
      WHERE status = 'filled'
      GROUP BY strategy_name
      ORDER BY total_pnl DESC
    `);

    return result.rows.map((row) => ({
      strategy_name: row.strategy_name,
      total_pnl: parseFloat(row.total_pnl),
      total_trades: parseInt(row.total_trades, 10),
      win_rate: parseFloat(row.win_rate),
    }));
  }

  /**
   * Get daily P&L
   */
  async getDailyPnL(days: number = 30): Promise<
    Array<{
      date: string;
      pnl: number;
      trades: number;
    }>
  > {
    const result = await db.query(
      `
      SELECT
        DATE(timestamp) as date,
        COUNT(*) as trades,
        COALESCE(SUM(
          CASE
            WHEN side = 'sell' THEN (price - entry_price) * quantity - fee
            ELSE 0
          END
        ), 0) as pnl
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
          AND timestamp >= NOW() - INTERVAL '${days} days'
      ) as subquery
      GROUP BY DATE(timestamp)
      ORDER BY date DESC
    `
    );

    return result.rows.map((row) => ({
      date: row.date,
      pnl: parseFloat(row.pnl),
      trades: parseInt(row.trades, 10),
    }));
  }

  /**
   * Get current exchange rate (USDT to KRW)
   */
  async getExchangeRate(): Promise<number> {
    try {
      // Get USDT price in KRW from Upbit
      const usdtPrice = await upbitClient.getPrice('KRW-USDT');

      // Store in database
      await db.query(
        `INSERT INTO exchange_rates (from_currency, to_currency, rate, timestamp)
         VALUES ($1, $2, $3, NOW())`,
        ['USDT', 'KRW', usdtPrice]
      );

      return usdtPrice;
    } catch (error) {
      logger.error('Failed to get exchange rate', { error });
      // Return default rate if failed
      return 1300; // Default ~1300 KRW per USDT
    }
  }

  /**
   * Update all open positions with current prices
   */
  async updateAllPositions(): Promise<void> {
    const openPositions = await db.query<Position>(
      `SELECT * FROM positions WHERE is_closed = FALSE`
    );

    for (const position of openPositions.rows) {
      await this.calculateUnrealizedPnL(position);
    }

    logger.info('Updated all open positions', { count: openPositions.rowCount });
  }
}

export const pnlService = new PnLService();
