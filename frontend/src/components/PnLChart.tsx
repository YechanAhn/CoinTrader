import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { DailyPnL } from '../types';
import { formatCurrency, formatDateShort } from '../utils/format';

interface PnLChartProps {
  data: DailyPnL[];
}

export const PnLChart: React.FC<PnLChartProps> = ({ data }) => {
  const chartData = data.map((item) => ({
    date: formatDateShort(item.date),
    pnl: item.pnl,
  }));

  return (
    <div className="bg-white dark:bg-gray-800 rounded-lg shadow p-6">
      <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">
        일별 손익 추이
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData}>
          <CartesianGrid strokeDasharray="3 3" />
          <XAxis
            dataKey="date"
            tick={{ fill: '#6B7280' }}
            tickFormatter={(value) => value.slice(5)} // Show MM-DD
          />
          <YAxis
            tick={{ fill: '#6B7280' }}
            tickFormatter={(value) => formatCurrency(value)}
          />
          <Tooltip
            formatter={(value: number) => formatCurrency(value)}
            contentStyle={{
              backgroundColor: '#1F2937',
              border: 'none',
              borderRadius: '0.5rem',
              color: '#F9FAFB',
            }}
          />
          <Line
            type="monotone"
            dataKey="pnl"
            stroke="#0EA5E9"
            strokeWidth={2}
            dot={{ fill: '#0EA5E9', r: 4 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};
