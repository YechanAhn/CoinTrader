export const formatNumber = (num: number, decimals: number = 2): string => {
  return num.toLocaleString('ko-KR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
};

export const formatCurrency = (num: number, currency: string = 'KRW'): string => {
  if (currency === 'KRW') {
    return `₩${formatNumber(num, 0)}`;
  } else if (currency === 'USDT' || currency === 'USD') {
    return `$${formatNumber(num, 2)}`;
  }
  return `${formatNumber(num, 2)} ${currency}`;
};

export const formatPercent = (num: number): string => {
  const sign = num >= 0 ? '+' : '';
  return `${sign}${formatNumber(num, 2)}%`;
};

export const formatDate = (date: string): string => {
  return new Date(date).toLocaleString('ko-KR');
};

export const formatDateShort = (date: string): string => {
  return new Date(date).toLocaleDateString('ko-KR');
};
