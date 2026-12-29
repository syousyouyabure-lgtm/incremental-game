const SUFFIXES = [
  { value: 1e24, suffix: 'Sp' },
  { value: 1e21, suffix: 'Sx' },
  { value: 1e18, suffix: 'Qi' },
  { value: 1e15, suffix: 'Qa' },
  { value: 1e12, suffix: 'T' },
  { value: 1e9, suffix: 'B' },
  { value: 1e6, suffix: 'M' },
  { value: 1e3, suffix: 'K' },
];

export function formatNumber(n: number): string {
  if (!Number.isFinite(n)) return '∞';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(n);
  if (abs < 1000) {
    if (abs < 10 && abs !== Math.floor(abs)) {
      return `${sign}${abs.toFixed(1).replace(/\.0$/, '')}`;
    }
    return `${sign}${Math.floor(abs)}`;
  }
  if (abs >= 1e27) {
    return `${sign}${abs.toExponential(2)}`;
  }
  for (const s of SUFFIXES) {
    if (abs >= s.value) {
      const val = abs / s.value;
      const digits = val >= 100 ? 0 : val >= 10 ? 1 : 2;
      return `${sign}${val.toFixed(digits).replace(/\.0+$/, '').replace(/(\.\d)0$/, '$1')}${s.suffix}`;
    }
  }
  return `${sign}${Math.floor(abs)}`;
}

export function formatRate(n: number): string {
  if (n <= 0) return '0/s';
  if (n < 0.1) return `${n.toFixed(2).replace(/0$/, '')}/s`;
  if (n < 10) return `${n.toFixed(1).replace(/\.0$/, '')}/s`;
  return `${formatNumber(n)}/s`;
}

export function formatMinutes(mins: number): string {
  if (mins <= 0) return '0分';
  const total = Math.round(mins);
  const hours = Math.floor(total / 60);
  const rem = total % 60;
  if (hours === 0) return `${rem}分`;
  if (rem === 0) return `${hours}時間`;
  return `${hours}時間${rem}分`;
}

export function formatSecondsShort(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  if (h > 0) return `${h}時間${m}分`;
  if (m > 0) return `${m}分${r}秒`;
  return `${r}秒`;
}
