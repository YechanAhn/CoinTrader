import axios from 'axios';
import {
  DashboardStats,
  Position,
  Trade,
  DailyPnL,
  ExchangePnL,
  StrategyPnL,
} from '../types';

const api = axios.create({
  baseURL: '/api',
  timeout: 10000,
});

export const dashboardApi = {
  getStats: async (): Promise<DashboardStats> => {
    const response = await api.get('/dashboard/stats');
    return response.data;
  },

  getPositions: async (status?: 'open' | 'closed'): Promise<Position[]> => {
    const response = await api.get('/dashboard/positions', {
      params: { status },
    });
    return response.data;
  },

  getTrades: async (params?: {
    exchange?: string;
    symbol?: string;
    limit?: number;
  }): Promise<Trade[]> => {
    const response = await api.get('/dashboard/trades', { params });
    return response.data;
  },

  getDailyPnL: async (days: number = 30): Promise<DailyPnL[]> => {
    const response = await api.get('/dashboard/pnl/daily', {
      params: { days },
    });
    return response.data;
  },

  getPnLByExchange: async (): Promise<{
    binance: ExchangePnL;
    upbit: ExchangePnL;
  }> => {
    const response = await api.get('/dashboard/pnl/by-exchange');
    return response.data;
  },

  getPnLByStrategy: async (): Promise<StrategyPnL[]> => {
    const response = await api.get('/dashboard/pnl/by-strategy');
    return response.data;
  },

  getBalances: async (): Promise<any> => {
    const response = await api.get('/dashboard/balances');
    return response.data;
  },

  getSignals: async (limit: number = 50): Promise<any[]> => {
    const response = await api.get('/dashboard/signals', {
      params: { limit },
    });
    return response.data;
  },
};

export default api;
