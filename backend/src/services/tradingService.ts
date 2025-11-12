import { v4 as uuidv4 } from 'uuid';
import { db } from '../database';
import { binanceClient } from '../exchanges/binance';
import { upbitClient } from '../exchanges/upbit';
import { logger } from '../utils/logger';
import { config } from '../config';
import {
  TradingViewSignal,
  Trade,
  OrderSide,
  OrderStatus,
  ExchangeName,
  InsufficientBalanceError,
  ExchangeError,
} from '../types';

export class TradingService {
  /**
   * Execute trade based on TradingView signal
   */
  async executeTrade(signal: TradingViewSignal): Promise<Trade> {
    logger.info('Executing trade from signal', { signal });

    // Check if trading is enabled
    if (!config.trading.enableTrading) {
      logger.warn('Trading is disabled, skipping execution');
      throw new Error('Trading is disabled');
    }

    // Validate signal
    this.validateSignal(signal);

    // Store signal in database
    await this.storeSignal(signal);

    // Execute trade based on exchange
    let trade: Trade;
    if (signal.exchange === 'binance') {
      trade = await this.executeBinanceTrade(signal);
    } else if (signal.exchange === 'upbit') {
      trade = await this.executeUpbitTrade(signal);
    } else {
      throw new Error(`Unsupported exchange: ${signal.exchange}`);
    }

    // Store trade in database
    await this.storeTrade(trade);

    // Update position
    await this.updatePosition(trade);

    logger.info('Trade executed successfully', { trade });
    return trade;
  }

  /**
   * Validate trading signal
   */
  private validateSignal(signal: TradingViewSignal): void {
    if (!signal.exchange || !signal.symbol || !signal.action) {
      throw new Error('Invalid signal: missing required fields');
    }

    if (!['buy', 'sell', 'close'].includes(signal.action)) {
      throw new Error(`Invalid action: ${signal.action}`);
    }

    if (!['binance', 'upbit'].includes(signal.exchange)) {
      throw new Error(`Invalid exchange: ${signal.exchange}`);
    }
  }

  /**
   * Execute Binance trade
   */
  private async executeBinanceTrade(signal: TradingViewSignal): Promise<Trade> {
    const { symbol, action, quantity } = signal;

    // Get current price if not provided
    const currentPrice = signal.price || (await binanceClient.getPrice(symbol));

    // Determine order side
    const side: OrderSide = action === 'buy' ? 'buy' : 'sell';

    // Calculate quantity if not provided
    let tradeQuantity = quantity;
    if (!tradeQuantity) {
      const balances = await binanceClient.getBalances();
      const baseAsset = symbol.replace('USDT', '');
      const balance = balances.find((b) => b.asset === (side === 'buy' ? 'USDT' : baseAsset));

      if (!balance) {
        throw new InsufficientBalanceError(
          `Insufficient balance for ${side}`,
          0,
          0
        );
      }

      const available = parseFloat(balance.free);
      if (side === 'buy') {
        // Buy: use USD amount and convert to quantity
        const maxAmount = Math.min(config.trading.maxTradeAmountUSD, available);
        tradeQuantity = maxAmount / currentPrice;
      } else {
        // Sell: use available base asset
        tradeQuantity = available;
      }
    }

    // Check minimum order size
    if (tradeQuantity * currentPrice < 10) {
      throw new Error(`Order size too small: ${tradeQuantity * currentPrice} USDT`);
    }

    // Execute market order
    try {
      const order = await binanceClient.createMarketOrder(symbol, side, tradeQuantity);

      // Calculate fee
      const fee =
        order.fills?.reduce((sum, fill) => sum + parseFloat(fill.commission), 0) ||
        tradeQuantity * currentPrice * config.trading.defaultFees.binance;

      const trade: Trade = {
        id: uuidv4(),
        exchange: 'binance',
        symbol,
        side,
        order_type: 'market',
        quantity: parseFloat(order.executedQty),
        price: parseFloat(order.cummulativeQuoteQty) / parseFloat(order.executedQty),
        fee,
        fee_currency: order.fills?.[0]?.commissionAsset || 'USDT',
        timestamp: new Date(order.transactTime),
        strategy_name: signal.strategy,
        status: 'filled',
        order_id: order.orderId.toString(),
        executed_quantity: parseFloat(order.executedQty),
        average_price: parseFloat(order.cummulativeQuoteQty) / parseFloat(order.executedQty),
      };

      return trade;
    } catch (error) {
      logger.error('Failed to execute Binance trade', { error, signal });
      throw error;
    }
  }

  /**
   * Execute Upbit trade
   */
  private async executeUpbitTrade(signal: TradingViewSignal): Promise<Trade> {
    const { symbol, action } = signal;

    // Get current price
    const currentPrice = signal.price || (await upbitClient.getPrice(symbol));

    // Determine order side
    const side: OrderSide = action === 'buy' ? 'buy' : 'sell';

    // Get balances
    const balances = await upbitClient.getBalances();

    let tradeQuantity: number;
    let tradePrice: number;

    if (side === 'buy') {
      // Buy: use KRW amount
      const krwBalance = balances.find((b) => b.currency === 'KRW');
      if (!krwBalance) {
        throw new InsufficientBalanceError('Insufficient KRW balance', 0, 0);
      }

      const available = parseFloat(krwBalance.balance);
      tradePrice = Math.min(config.trading.maxTradeAmountKRW, available);

      if (tradePrice < 5000) {
        throw new Error(`Order size too small: ${tradePrice} KRW (minimum 5,000 KRW)`);
      }

      // Execute market buy order
      const order = await upbitClient.createMarketBuyOrder(symbol, tradePrice);

      // Calculate actual quantity from executed order
      tradeQuantity = parseFloat(order.executed_volume);
      const executedPrice = parseFloat(order.price) || currentPrice;
      const fee = parseFloat(order.paid_fee);

      const trade: Trade = {
        id: uuidv4(),
        exchange: 'upbit',
        symbol,
        side,
        order_type: 'market',
        quantity: tradeQuantity,
        price: executedPrice,
        fee,
        fee_currency: 'KRW',
        timestamp: new Date(order.created_at),
        strategy_name: signal.strategy,
        status: order.state === 'done' ? 'filled' : 'pending',
        order_id: order.uuid,
        executed_quantity: tradeQuantity,
        average_price: executedPrice,
      };

      return trade;
    } else {
      // Sell: use available coin quantity
      const currency = symbol.replace('KRW-', '');
      const coinBalance = balances.find((b) => b.currency === currency);

      if (!coinBalance) {
        throw new InsufficientBalanceError(
          `Insufficient ${currency} balance`,
          0,
          0
        );
      }

      tradeQuantity = parseFloat(coinBalance.balance);

      if (tradeQuantity * currentPrice < 5000) {
        throw new Error(
          `Order value too small: ${tradeQuantity * currentPrice} KRW (minimum 5,000 KRW)`
        );
      }

      // Execute market sell order
      const order = await upbitClient.createMarketSellOrder(symbol, tradeQuantity);

      const executedPrice = parseFloat(order.price) || currentPrice;
      const fee = parseFloat(order.paid_fee);

      const trade: Trade = {
        id: uuidv4(),
        exchange: 'upbit',
        symbol,
        side,
        order_type: 'market',
        quantity: tradeQuantity,
        price: executedPrice,
        fee,
        fee_currency: 'KRW',
        timestamp: new Date(order.created_at),
        strategy_name: signal.strategy,
        status: order.state === 'done' ? 'filled' : 'pending',
        order_id: order.uuid,
        executed_quantity: parseFloat(order.executed_volume),
        average_price: executedPrice,
      };

      return trade;
    }
  }

  /**
   * Store signal in database
   */
  private async storeSignal(signal: TradingViewSignal): Promise<void> {
    const query = `
      INSERT INTO signals (exchange, symbol, action, strategy, price, quantity, received_at)
      VALUES ($1, $2, $3, $4, $5, $6, NOW())
    `;

    await db.query(query, [
      signal.exchange,
      signal.symbol,
      signal.action,
      signal.strategy,
      signal.price || null,
      signal.quantity || null,
    ]);
  }

  /**
   * Store trade in database
   */
  private async storeTrade(trade: Trade): Promise<void> {
    const query = `
      INSERT INTO trades (
        id, exchange, symbol, side, order_type, quantity, price, fee, fee_currency,
        timestamp, strategy_name, status, order_id, executed_quantity, average_price
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15)
    `;

    await db.query(query, [
      trade.id,
      trade.exchange,
      trade.symbol,
      trade.side,
      trade.order_type,
      trade.quantity,
      trade.price,
      trade.fee,
      trade.fee_currency,
      trade.timestamp,
      trade.strategy_name,
      trade.status,
      trade.order_id,
      trade.executed_quantity,
      trade.average_price,
    ]);
  }

  /**
   * Update position after trade
   */
  private async updatePosition(trade: Trade): Promise<void> {
    const { exchange, symbol, side, quantity, price, fee } = trade;

    // Check if position exists
    const existingPosition = await db.query(
      `SELECT * FROM positions WHERE exchange = $1 AND symbol = $2 AND is_closed = FALSE`,
      [exchange, symbol]
    );

    if (side === 'buy') {
      if (existingPosition.rows.length === 0) {
        // Open new position
        await db.query(
          `INSERT INTO positions (exchange, symbol, entry_price, quantity, current_price, total_fee, opened_at)
           VALUES ($1, $2, $3, $4, $5, $6, NOW())`,
          [exchange, symbol, price, quantity, price, fee]
        );
      } else {
        // Add to existing position
        const pos = existingPosition.rows[0];
        const newQuantity = parseFloat(pos.quantity) + quantity;
        const newEntryPrice =
          (parseFloat(pos.entry_price) * parseFloat(pos.quantity) + price * quantity) /
          newQuantity;
        const newTotalFee = parseFloat(pos.total_fee) + fee;

        await db.query(
          `UPDATE positions SET quantity = $1, entry_price = $2, current_price = $3, total_fee = $4
           WHERE id = $5`,
          [newQuantity, newEntryPrice, price, newTotalFee, pos.id]
        );
      }
    } else if (side === 'sell') {
      if (existingPosition.rows.length > 0) {
        const pos = existingPosition.rows[0];
        const posQuantity = parseFloat(pos.quantity);

        if (quantity >= posQuantity) {
          // Close position
          const realizedPnl = (price - parseFloat(pos.entry_price)) * posQuantity - fee;
          await db.query(
            `UPDATE positions SET is_closed = TRUE, closed_at = NOW(), realized_pnl = $1, current_price = $2
             WHERE id = $3`,
            [realizedPnl, price, pos.id]
          );
        } else {
          // Partial sell
          const newQuantity = posQuantity - quantity;
          const partialPnl = (price - parseFloat(pos.entry_price)) * quantity - fee;
          const newTotalFee = parseFloat(pos.total_fee) + fee;
          const newRealizedPnl = parseFloat(pos.realized_pnl) + partialPnl;

          await db.query(
            `UPDATE positions SET quantity = $1, total_fee = $2, realized_pnl = $3, current_price = $4
             WHERE id = $5`,
            [newQuantity, newTotalFee, newRealizedPnl, price, pos.id]
          );
        }
      }
    }
  }
}

export const tradingService = new TradingService();
