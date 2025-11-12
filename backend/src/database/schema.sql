-- CoinTrader Database Schema

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Trades Table
CREATE TABLE IF NOT EXISTS trades (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exchange VARCHAR(20) NOT NULL CHECK (exchange IN ('binance', 'upbit')),
    symbol VARCHAR(50) NOT NULL,
    side VARCHAR(10) NOT NULL CHECK (side IN ('buy', 'sell')),
    order_type VARCHAR(10) NOT NULL CHECK (order_type IN ('market', 'limit')),
    quantity DECIMAL(20, 8) NOT NULL,
    price DECIMAL(20, 8) NOT NULL,
    fee DECIMAL(20, 8) NOT NULL DEFAULT 0,
    fee_currency VARCHAR(10) NOT NULL,
    timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
    strategy_name VARCHAR(100),
    status VARCHAR(20) NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'filled', 'cancelled', 'failed')),
    order_id VARCHAR(100),
    executed_quantity DECIMAL(20, 8),
    average_price DECIMAL(20, 8),
    error_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Positions Table
CREATE TABLE IF NOT EXISTS positions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exchange VARCHAR(20) NOT NULL CHECK (exchange IN ('binance', 'upbit')),
    symbol VARCHAR(50) NOT NULL,
    entry_price DECIMAL(20, 8) NOT NULL,
    quantity DECIMAL(20, 8) NOT NULL,
    current_price DECIMAL(20, 8) NOT NULL,
    unrealized_pnl DECIMAL(20, 8) NOT NULL DEFAULT 0,
    realized_pnl DECIMAL(20, 8) NOT NULL DEFAULT 0,
    total_fee DECIMAL(20, 8) NOT NULL DEFAULT 0,
    opened_at TIMESTAMP NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMP,
    is_closed BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Signals Table
CREATE TABLE IF NOT EXISTS signals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exchange VARCHAR(20) NOT NULL CHECK (exchange IN ('binance', 'upbit')),
    symbol VARCHAR(50) NOT NULL,
    action VARCHAR(10) NOT NULL CHECK (action IN ('buy', 'sell', 'close')),
    strategy VARCHAR(100) NOT NULL,
    price DECIMAL(20, 8),
    quantity DECIMAL(20, 8),
    received_at TIMESTAMP NOT NULL DEFAULT NOW(),
    processed BOOLEAN NOT NULL DEFAULT FALSE,
    executed_trade_id UUID REFERENCES trades(id),
    error_message TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Balances Table (Snapshot)
CREATE TABLE IF NOT EXISTS balances (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    exchange VARCHAR(20) NOT NULL CHECK (exchange IN ('binance', 'upbit')),
    currency VARCHAR(10) NOT NULL,
    available DECIMAL(20, 8) NOT NULL,
    locked DECIMAL(20, 8) NOT NULL,
    total_value_krw DECIMAL(20, 2) NOT NULL,
    timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Exchange Rates Table
CREATE TABLE IF NOT EXISTS exchange_rates (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    from_currency VARCHAR(10) NOT NULL,
    to_currency VARCHAR(10) NOT NULL,
    rate DECIMAL(20, 8) NOT NULL,
    timestamp TIMESTAMP NOT NULL DEFAULT NOW(),
    created_at TIMESTAMP NOT NULL DEFAULT NOW()
);

-- Performance Metrics Table
CREATE TABLE IF NOT EXISTS performance_metrics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    date DATE NOT NULL,
    total_value_krw DECIMAL(20, 2) NOT NULL,
    daily_pnl DECIMAL(20, 2) NOT NULL,
    daily_pnl_percent DECIMAL(10, 4) NOT NULL,
    total_trades INTEGER NOT NULL,
    winning_trades INTEGER NOT NULL,
    losing_trades INTEGER NOT NULL,
    win_rate DECIMAL(10, 4) NOT NULL,
    total_fees DECIMAL(20, 2) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT NOW(),
    UNIQUE(date)
);

-- Indexes for better query performance
CREATE INDEX idx_trades_exchange_symbol ON trades(exchange, symbol);
CREATE INDEX idx_trades_timestamp ON trades(timestamp DESC);
CREATE INDEX idx_trades_status ON trades(status);
CREATE INDEX idx_trades_strategy ON trades(strategy_name);

CREATE INDEX idx_positions_exchange_symbol ON positions(exchange, symbol);
CREATE INDEX idx_positions_is_closed ON positions(is_closed);
CREATE INDEX idx_positions_opened_at ON positions(opened_at DESC);

CREATE INDEX idx_signals_received_at ON signals(received_at DESC);
CREATE INDEX idx_signals_processed ON signals(processed);

CREATE INDEX idx_balances_exchange ON balances(exchange);
CREATE INDEX idx_balances_timestamp ON balances(timestamp DESC);

CREATE INDEX idx_exchange_rates_currencies ON exchange_rates(from_currency, to_currency);
CREATE INDEX idx_exchange_rates_timestamp ON exchange_rates(timestamp DESC);

CREATE INDEX idx_performance_date ON performance_metrics(date DESC);

-- Trigger to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_trades_updated_at BEFORE UPDATE ON trades
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_positions_updated_at BEFORE UPDATE ON positions
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Views for easier querying

-- Open Positions View
CREATE OR REPLACE VIEW open_positions AS
SELECT
    p.*,
    (p.current_price - p.entry_price) * p.quantity - p.total_fee AS current_pnl,
    ((p.current_price - p.entry_price) / p.entry_price * 100) AS pnl_percent
FROM positions p
WHERE p.is_closed = FALSE;

-- Daily Summary View
CREATE OR REPLACE VIEW daily_summary AS
SELECT
    DATE(timestamp) as date,
    exchange,
    COUNT(*) as total_trades,
    SUM(CASE WHEN side = 'buy' THEN 1 ELSE 0 END) as buy_trades,
    SUM(CASE WHEN side = 'sell' THEN 1 ELSE 0 END) as sell_trades,
    SUM(quantity * price) as total_volume,
    SUM(fee) as total_fees
FROM trades
WHERE status = 'filled'
GROUP BY DATE(timestamp), exchange
ORDER BY date DESC;
