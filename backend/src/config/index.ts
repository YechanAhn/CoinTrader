import dotenv from 'dotenv';

dotenv.config();

export const config = {
  // Server
  port: parseInt(process.env.PORT || '3000', 10),
  nodeEnv: process.env.NODE_ENV || 'development',

  // Database
  database: {
    host: process.env.DB_HOST || 'localhost',
    port: parseInt(process.env.DB_PORT || '5432', 10),
    name: process.env.DB_NAME || 'cointrader',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASSWORD || '',
  },

  // Binance
  binance: {
    apiKey: process.env.BINANCE_API_KEY || '',
    apiSecret: process.env.BINANCE_API_SECRET || '',
    testnet: process.env.BINANCE_TESTNET === 'true',
    baseUrl: process.env.BINANCE_TESTNET === 'true'
      ? 'https://testnet.binance.vision/api'
      : 'https://api.binance.com/api',
  },

  // Upbit
  upbit: {
    accessKey: process.env.UPBIT_ACCESS_KEY || '',
    secretKey: process.env.UPBIT_SECRET_KEY || '',
    baseUrl: 'https://api.upbit.com/v1',
  },

  // Webhook
  webhook: {
    secret: process.env.WEBHOOK_SECRET || 'default-secret-change-me',
  },

  // Trading
  trading: {
    maxTradeAmountUSD: parseFloat(process.env.MAX_TRADE_AMOUNT_USD || '1000'),
    maxTradeAmountKRW: parseFloat(process.env.MAX_TRADE_AMOUNT_KRW || '1000000'),
    enableTrading: process.env.ENABLE_TRADING === 'true',
    defaultFees: {
      binance: 0.001, // 0.1%
      upbit: 0.0005,  // 0.05%
    },
  },

  // Logging
  logging: {
    level: process.env.LOG_LEVEL || 'info',
  },
};

// Validate required configuration
export function validateConfig(): void {
  const required = [
    'BINANCE_API_KEY',
    'BINANCE_API_SECRET',
    'UPBIT_ACCESS_KEY',
    'UPBIT_SECRET_KEY',
    'WEBHOOK_SECRET',
  ];

  const missing = required.filter(key => !process.env[key]);

  if (missing.length > 0 && process.env.NODE_ENV === 'production') {
    console.warn(`Warning: Missing required environment variables: ${missing.join(', ')}`);
  }
}
