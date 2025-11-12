import React, { useEffect, useState } from 'react';
import { dashboardApi } from '../services/api';
import { StatCard } from '../components/StatCard';
import { PnLChart } from '../components/PnLChart';
import { PositionsTable } from '../components/PositionsTable';
import { TradesTable } from '../components/TradesTable';
import { formatCurrency, formatPercent } from '../utils/format';
import { TrendingUp, TrendingDown, Activity, DollarSign } from 'lucide-react';
import type {
  DashboardStats,
  Position,
  Trade,
  DailyPnL,
} from '../types';

export const Dashboard: React.FC = () => {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [positions, setPositions] = useState<Position[]>([]);
  const [trades, setTrades] = useState<Trade[]>([]);
  const [dailyPnL, setDailyPnL] = useState<DailyPnL[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchData = async () => {
    try {
      setLoading(true);
      setError(null);

      const [statsData, positionsData, tradesData, pnlData] = await Promise.all([
        dashboardApi.getStats(),
        dashboardApi.getPositions('open'),
        dashboardApi.getTrades({ limit: 20 }),
        dashboardApi.getDailyPnL(30),
      ]);

      setStats(statsData);
      setPositions(positionsData);
      setTrades(tradesData);
      setDailyPnL(pnlData);
    } catch (err) {
      console.error('Failed to fetch dashboard data:', err);
      setError('데이터를 불러오는데 실패했습니다.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();

    // Refresh data every 30 seconds
    const interval = setInterval(fetchData, 30000);

    return () => clearInterval(interval);
  }, []);

  if (loading && !stats) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-32 w-32 border-b-2 border-primary-600 mx-auto"></div>
          <p className="mt-4 text-gray-600 dark:text-gray-400">데이터 로딩 중...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center justify-center h-screen">
        <div className="text-center">
          <p className="text-red-600 dark:text-red-400">{error}</p>
          <button
            onClick={fetchData}
            className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            다시 시도
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100 dark:bg-gray-900">
      <header className="bg-white dark:bg-gray-800 shadow">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
          <div className="flex items-center justify-between">
            <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
              CoinTrader 대시보드
            </h1>
            <button
              onClick={fetchData}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 flex items-center gap-2"
            >
              <Activity size={20} />
              새로고침
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard
            title="총 자산"
            value={formatCurrency(stats?.total_value_krw || 0)}
            icon={<DollarSign className="text-primary-600" size={24} />}
          />
          <StatCard
            title="총 손익"
            value={formatCurrency(stats?.total_pnl || 0)}
            change={formatPercent(stats?.total_pnl_percent || 0)}
            positive={(stats?.total_pnl || 0) >= 0}
            icon={
              (stats?.total_pnl || 0) >= 0 ? (
                <TrendingUp className="text-green-600" size={24} />
              ) : (
                <TrendingDown className="text-red-600" size={24} />
              )
            }
          />
          <StatCard
            title="오늘 손익"
            value={formatCurrency(stats?.today_pnl || 0)}
            positive={(stats?.today_pnl || 0) >= 0}
          />
          <StatCard
            title="보유 포지션"
            value={`${stats?.open_positions || 0}개`}
          />
        </div>

        {/* Stats Cards - Row 2 */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
          <StatCard title="총 거래 수" value={`${stats?.total_trades || 0}회`} />
          <StatCard
            title="승률"
            value={`${(stats?.win_rate || 0).toFixed(1)}%`}
            positive={(stats?.win_rate || 0) >= 50}
          />
        </div>

        {/* P&L Chart */}
        <div className="mb-8">
          <PnLChart data={dailyPnL} />
        </div>

        {/* Positions Table */}
        <div className="mb-8">
          <PositionsTable positions={positions} />
        </div>

        {/* Trades Table */}
        <div>
          <TradesTable trades={trades} />
        </div>
      </main>
    </div>
  );
};
