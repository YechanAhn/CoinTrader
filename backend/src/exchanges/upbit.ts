import axios, { AxiosInstance } from 'axios';
import jwt from 'jsonwebtoken';
import crypto from 'crypto';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { logger } from '../utils/logger';
import {
  ExchangeName,
  OrderSide,
  OrderType,
  UpbitOrderResponse,
  UpbitBalance,
  ExchangeError,
} from '../types';

export class UpbitClient {
  private accessKey: string;
  private secretKey: string;
  private baseUrl: string;
  private client: AxiosInstance;
  private readonly exchange: ExchangeName = 'upbit';

  constructor() {
    this.accessKey = config.upbit.accessKey;
    this.secretKey = config.upbit.secretKey;
    this.baseUrl = config.upbit.baseUrl;

    this.client = axios.create({
      baseURL: this.baseUrl,
      timeout: 10000,
    });

    // Response interceptor for error handling
    this.client.interceptors.response.use(
      (response) => response,
      (error) => {
        const message = error.response?.data?.error?.message || error.message;
        const code = error.response?.data?.error?.name;
        logger.error('Upbit API error', { message, code, error });
        throw new ExchangeError(message, this.exchange, code);
      }
    );
  }

  /**
   * Generate JWT token for authentication
   */
  private generateToken(queryParams?: Record<string, any>): string {
    const payload: any = {
      access_key: this.accessKey,
      nonce: uuidv4(),
    };

    if (queryParams) {
      const query = new URLSearchParams(queryParams).toString();
      const hash = crypto.createHash('sha512').update(query, 'utf-8').digest('hex');
      payload.query_hash = hash;
      payload.query_hash_alg = 'SHA512';
    }

    return jwt.sign(payload, this.secretKey);
  }

  /**
   * Get account balances
   */
  async getBalances(): Promise<UpbitBalance[]> {
    try {
      const token = this.generateToken();

      const response = await this.client.get('/accounts', {
        headers: { Authorization: `Bearer ${token}` },
      });

      const balances: UpbitBalance[] = response.data.filter(
        (b: UpbitBalance) => parseFloat(b.balance) > 0 || parseFloat(b.locked) > 0
      );

      logger.info('Fetched Upbit balances', { count: balances.length });
      return balances;
    } catch (error) {
      logger.error('Failed to fetch Upbit balances', { error });
      throw error;
    }
  }

  /**
   * Get current price for a market
   */
  async getPrice(market: string): Promise<number> {
    try {
      const response = await this.client.get('/ticker', {
        params: { markets: market },
      });
      return response.data[0].trade_price;
    } catch (error) {
      logger.error('Failed to fetch Upbit price', { market, error });
      throw error;
    }
  }

  /**
   * Create market order (buy)
   */
  async createMarketBuyOrder(market: string, price: number): Promise<UpbitOrderResponse> {
    try {
      const params = {
        market,
        side: 'bid',
        ord_type: 'price',
        price: price.toString(),
      };

      const token = this.generateToken(params);

      const response = await this.client.post('/orders', params, {
        headers: { Authorization: `Bearer ${token}` },
      });

      logger.info('Created Upbit market buy order', {
        market,
        price,
        uuid: response.data.uuid,
      });

      return response.data;
    } catch (error) {
      logger.error('Failed to create Upbit market buy order', { market, price, error });
      throw error;
    }
  }

  /**
   * Create market order (sell)
   */
  async createMarketSellOrder(market: string, volume: number): Promise<UpbitOrderResponse> {
    try {
      const params = {
        market,
        side: 'ask',
        ord_type: 'market',
        volume: volume.toString(),
      };

      const token = this.generateToken(params);

      const response = await this.client.post('/orders', params, {
        headers: { Authorization: `Bearer ${token}` },
      });

      logger.info('Created Upbit market sell order', {
        market,
        volume,
        uuid: response.data.uuid,
      });

      return response.data;
    } catch (error) {
      logger.error('Failed to create Upbit market sell order', { market, volume, error });
      throw error;
    }
  }

  /**
   * Create limit order
   */
  async createLimitOrder(
    market: string,
    side: OrderSide,
    volume: number,
    price: number
  ): Promise<UpbitOrderResponse> {
    try {
      const params = {
        market,
        side: side === 'buy' ? 'bid' : 'ask',
        ord_type: 'limit',
        volume: volume.toString(),
        price: price.toString(),
      };

      const token = this.generateToken(params);

      const response = await this.client.post('/orders', params, {
        headers: { Authorization: `Bearer ${token}` },
      });

      logger.info('Created Upbit limit order', {
        market,
        side,
        volume,
        price,
        uuid: response.data.uuid,
      });

      return response.data;
    } catch (error) {
      logger.error('Failed to create Upbit limit order', {
        market,
        side,
        volume,
        price,
        error,
      });
      throw error;
    }
  }

  /**
   * Cancel order
   */
  async cancelOrder(uuid: string): Promise<void> {
    try {
      const params = { uuid };
      const token = this.generateToken(params);

      await this.client.delete('/order', {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      logger.info('Cancelled Upbit order', { uuid });
    } catch (error) {
      logger.error('Failed to cancel Upbit order', { uuid, error });
      throw error;
    }
  }

  /**
   * Get order status
   */
  async getOrder(uuid: string): Promise<UpbitOrderResponse> {
    try {
      const params = { uuid };
      const token = this.generateToken(params);

      const response = await this.client.get('/order', {
        params,
        headers: { Authorization: `Bearer ${token}` },
      });

      return response.data;
    } catch (error) {
      logger.error('Failed to get Upbit order', { uuid, error });
      throw error;
    }
  }

  /**
   * Get all markets
   */
  async getMarkets(): Promise<any[]> {
    try {
      const response = await this.client.get('/market/all');
      return response.data;
    } catch (error) {
      logger.error('Failed to get Upbit markets', { error });
      throw error;
    }
  }

  /**
   * Test connectivity
   */
  async ping(): Promise<boolean> {
    try {
      await this.client.get('/market/all');
      logger.info('Upbit API ping successful');
      return true;
    } catch (error) {
      logger.error('Upbit API ping failed', { error });
      return false;
    }
  }
}

export const upbitClient = new UpbitClient();
