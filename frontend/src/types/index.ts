export interface DashboardStats {
  total_value_krw: number;
  total_pnl: number;
  total_pnl_percent: number;
  today_pnl: number;
  open_positions: number;
  total_trades: number;
  win_rate: number;
}

export interface Position {
  id: string;
  exchange: 'binance' | 'upbit';
  symbol: string;
  entry_price: number;
  quantity: number;
  current_price: number;
  unrealized_pnl: number;
  realized_pnl: number;
  total_fee: number;
  opened_at: string;
  closed_at?: string;
  is_closed: boolean;
}

export interface Trade {
  id: string;
  exchange: 'binance' | 'upbit';
  symbol: string;
  side: 'buy' | 'sell';
  order_type: 'market' | 'limit';
  quantity: number;
  price: number;
  fee: number;
  fee_currency: string;
  timestamp: string;
  strategy_name: string;
  status: string;
}

export interface DailyPnL {
  date: string;
  pnl: number;
  trades: number;
}

export interface ExchangePnL {
  realized_pnl: number;
  unrealized_pnl: number;
  total_pnl: number;
  total_fees: number;
}

export interface StrategyPnL {
  strategy_name: string;
  total_pnl: number;
  total_trades: number;
  win_rate: number;
}
