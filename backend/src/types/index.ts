// Exchange Types
export type ExchangeName = 'binance' | 'upbit';
export type OrderSide = 'buy' | 'sell';
export type OrderType = 'market' | 'limit';
export type OrderStatus = 'pending' | 'filled' | 'cancelled' | 'failed';

// TradingView Signal
export interface TradingViewSignal {
  exchange: ExchangeName;
  symbol: string;
  action: 'buy' | 'sell' | 'close';
  strategy: string;
  price?: number;
  quantity?: number;
  timestamp: string;
}

// Trade
export interface Trade {
  id: string;
  exchange: ExchangeName;
  symbol: string;
  side: OrderSide;
  order_type: OrderType;
  quantity: number;
  price: number;
  fee: number;
  fee_currency: string;
  timestamp: Date;
  strategy_name: string;
  status: OrderStatus;
  order_id?: string;
  executed_quantity?: number;
  average_price?: number;
}

// Position
export interface Position {
  id: string;
  exchange: ExchangeName;
  symbol: string;
  entry_price: number;
  quantity: number;
  current_price: number;
  unrealized_pnl: number;
  realized_pnl: number;
  total_fee: number;
  opened_at: Date;
  closed_at?: Date;
}

// Balance
export interface Balance {
  id: string;
  exchange: ExchangeName;
  currency: string;
  available: number;
  locked: number;
  total_value_krw: number;
  timestamp: Date;
}

// Exchange Rate
export interface ExchangeRate {
  id: string;
  from_currency: string;
  to_currency: string;
  rate: number;
  timestamp: Date;
}

// P&L (Profit and Loss)
export interface PnLCalculation {
  trade_pnl: number;           // 매매 손익
  fee: number;                 // 거래 수수료
  exchange_loss: number;       // 환차손
  net_pnl: number;            // 순손익
  roi: number;                // 투자 수익률 (%)
}

// Dashboard Stats
export interface DashboardStats {
  total_value_krw: number;
  total_pnl: number;
  total_pnl_percent: number;
  today_pnl: number;
  open_positions: number;
  total_trades: number;
  win_rate: number;
}

// Exchange API Response Types
export interface BinanceOrderResponse {
  symbol: string;
  orderId: number;
  clientOrderId: string;
  transactTime: number;
  price: string;
  origQty: string;
  executedQty: string;
  cummulativeQuoteQty: string;
  status: string;
  type: string;
  side: string;
  fills?: Array<{
    price: string;
    qty: string;
    commission: string;
    commissionAsset: string;
  }>;
}

export interface UpbitOrderResponse {
  uuid: string;
  side: string;
  ord_type: string;
  price: string;
  state: string;
  market: string;
  created_at: string;
  volume: string;
  remaining_volume: string;
  reserved_fee: string;
  remaining_fee: string;
  paid_fee: string;
  locked: string;
  executed_volume: string;
  trades_count: number;
}

// Exchange Balance Types
export interface BinanceBalance {
  asset: string;
  free: string;
  locked: string;
}

export interface UpbitBalance {
  currency: string;
  balance: string;
  locked: string;
  avg_buy_price: string;
  avg_buy_price_modified: boolean;
  unit_currency: string;
}

// Error Types
export class ExchangeError extends Error {
  constructor(
    message: string,
    public exchange: ExchangeName,
    public code?: string
  ) {
    super(message);
    this.name = 'ExchangeError';
  }
}

export class InsufficientBalanceError extends Error {
  constructor(
    message: string,
    public required: number,
    public available: number
  ) {
    super(message);
    this.name = 'InsufficientBalanceError';
  }
}

export class InvalidSignalError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidSignalError';
  }
}
