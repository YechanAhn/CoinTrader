import axios, { AxiosInstance } from 'axios';
import crypto from 'crypto-js';
import { config } from '../config';
import { logger } from '../utils/logger';
import {
  ExchangeName,
  OrderSide,
  OrderType,
  BinanceOrderResponse,
  BinanceBalance,
  ExchangeError,
} from '../types';

export class BinanceClient {
  private apiKey: string;
  private apiSecret: string;
  private baseUrl: string;
  private client: AxiosInstance;
  private readonly exchange: ExchangeName = 'binance';

  constructor() {
    this.apiKey = config.binance.apiKey;
    this.apiSecret = config.binance.apiSecret;
    this.baseUrl = config.binance.baseUrl;

    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 10000,
    });

    // Request interceptor for authentication
    this.client.interceptors.request.use((config) => {
      if (config.params?.signature) {
        const query = new URLSearchParams(config.params).toString();
        const signature = crypto.HmacSHA256(query, this.apiSecret).toString();
        config.params.signature = signature;
      }
      return config;
    });

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        const message = error.response?.data?.msg || error.message;
        const code = error.response?.data?.code;
        logger.error('Binance API error', { message, code, error });
        throw new ExchangeError(message, this.exchange, code);
      }
    );
  }

  /**
   * Generate signature for authenticated requests
   */
  private sign(params: Record<string, any>): Record<string, any> {
    const timestamp = Date.now();
    const signedParams = { ...params, timestamp };
    return { ...signedParams, signature: true };
  }

  /**
   * Get account balances
   */
  async getBalances(): Promise<BinanceBalance[]> {
    try {
      const params = this.sign({});
      const response = await this.client.get('/v3/account', {
        params,
        headers: { 'X-MBX-APIKEY': this.apiKey },
      });

      const balances: BinanceBalance[] = response.data.balances.filter(
        (b: BinanceBalance) => parseFloat(b.free) > 0 || parseFloat(b.locked) > 0
      );

      logger.info('Fetched Binance balances', { count: balances.length });
      return balances;
    } catch (error) {
      logger.error('Failed to fetch Binance balances', { error });
      throw error;
    }
  }

  /**
   * Get current price for a symbol
   */
  async getPrice(symbol: string): Promise<number> {
    try {
      const response = await this.client.get('/v3/ticker/price', {
        params: { symbol },
      });
      return parseFloat(response.data.price);
    } catch (error) {
      logger.error('Failed to fetch Binance price', { symbol, error });
      throw error;
    }
  }

  /**
   * Create market order
   */
  async createMarketOrder(
    symbol: string,
    side: OrderSide,
    quantity: number
  ): Promise<BinanceOrderResponse> {
    try {
      const params = this.sign({
        symbol,
        side: side.toUpperCase(),
        type: 'MARKET',
        quantity: quantity.toFixed(8),
      });

      const response = await this.client.post('/v3/order', null, {
        params,
        headers: { 'X-MBX-APIKEY': this.apiKey },
      });

      logger.info('Created Binance market order', {
        symbol,
        side,
        quantity,
        orderId: response.data.orderId,
      });

      return response.data;
    } catch (error) {
      logger.error('Failed to create Binance market order', { symbol, side, quantity, error });
      throw error;
    }
  }

  /**
   * Create limit order
   */
  async createLimitOrder(
    symbol: string,
    side: OrderSide,
    quantity: number,
    price: number
  ): Promise<BinanceOrderResponse> {
    try {
      const params = this.sign({
        symbol,
        side: side.toUpperCase(),
        type: 'LIMIT',
        timeInForce: 'GTC',
        quantity: quantity.toFixed(8),
        price: price.toFixed(8),
      });

      const response = await this.client.post('/v3/order', null, {
        params,
        headers: { 'X-MBX-APIKEY': this.apiKey },
      });

      logger.info('Created Binance limit order', {
        symbol,
        side,
        quantity,
        price,
        orderId: response.data.orderId,
      });

      return response.data;
    } catch (error) {
      logger.error('Failed to create Binance limit order', {
        symbol,
        side,
        quantity,
        price,
        error,
      });
      throw error;
    }
  }

  /**
   * Cancel order
   */
  async cancelOrder(symbol: string, orderId: number): Promise<void> {
    try {
      const params = this.sign({ symbol, orderId });

      await this.client.delete('/v3/order', {
        params,
        headers: { 'X-MBX-APIKEY': this.apiKey },
      });

      logger.info('Cancelled Binance order', { symbol, orderId });
    } catch (error) {
      logger.error('Failed to cancel Binance order', { symbol, orderId, error });
      throw error;
    }
  }

  /**
   * Get order status
   */
  async getOrder(symbol: string, orderId: number): Promise<BinanceOrderResponse> {
    try {
      const params = this.sign({ symbol, orderId });

      const response = await this.client.get('/v3/order', {
        params,
        headers: { 'X-MBX-APIKEY': this.apiKey },
      });

      return response.data;
    } catch (error) {
      logger.error('Failed to get Binance order', { symbol, orderId, error });
      throw error;
    }
  }

  /**
   * Get symbol info (min quantity, price precision, etc.)
   */
  async getSymbolInfo(symbol: string): Promise<any> {
    try {
      const response = await this.client.get('/v3/exchangeInfo', {
        params: { symbol },
      });

      return response.data.symbols[0];
    } catch (error) {
      logger.error('Failed to get Binance symbol info', { symbol, error });
      throw error;
    }
  }

  /**
   * Test connectivity
   */
  async ping(): Promise<boolean> {
    try {
      await this.client.get('/v3/ping');
      logger.info('Binance API ping successful');
      return true;
    } catch (error) {
      logger.error('Binance API ping failed', { error });
      return false;
    }
  }
}

export const binanceClient = new BinanceClient();
