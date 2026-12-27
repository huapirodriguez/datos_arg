export function formatARS(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('es-AR', {
    style: 'currency',
    currency: 'ARS',
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatNumber(value: number | null | undefined, decimals = 2): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  return new Intl.NumberFormat('es-AR', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  }).format(value);
}

export function formatCompactARS(value: number | null | undefined): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  if (Math.abs(value) >= 1_000_000_000_000) {
    return `$${formatNumber(value / 1_000_000_000_000, 2)} B`;
  }
  if (Math.abs(value) >= 1_000_000_000) {
    return `$${formatNumber(value / 1_000_000_000, 2)} MM`;
  }
  if (Math.abs(value) >= 1_000_000) {
    return `$${formatNumber(value / 1_000_000, 2)} M`;
  }
  return formatARS(value, 0);
}

export function formatPercent(value: number | null | undefined, decimals = 1, signed = false): string {
  if (value === null || value === undefined || Number.isNaN(value)) return '—';
  const sign = signed && value > 0 ? '+' : '';
  return `${sign}${formatNumber(value, decimals)}%`;
}

export function formatDateES(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const datePart = isoDate.slice(0, 10);
  const parts = datePart.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const date = new Date(Date.UTC(year, month, day));
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('es-AR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatMonthYearES(isoDate: string | null | undefined): string {
  if (!isoDate) return '—';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length < 2) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const date = new Date(Date.UTC(year, month, 1));
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('es-AR', {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return '';
  const parts = isoDate.slice(0, 10).split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0].slice(2)}`;
}

export function daysUntilDate(isoDate: string): number {
  const now = new Date();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const parts = isoDate.slice(0, 10).split('-').map(Number);
  if (parts.length !== 3) return 0;
  const targetUtc = Date.UTC(parts[0], parts[1] - 1, parts[2]);
  return Math.round((targetUtc - todayUtc) / (1000 * 60 * 60 * 24));
}

export function getInitials(name: string): string {
  const cleaned = name.replace(/,/g, ' ').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AR';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function downloadCSV(filename: string, headers: string[], rows: Array<Array<string | number | null | undefined>>): void {
  const escapeCell = (val: string | number | null | undefined) => {
    const str = val === null || val === undefined ? '' : String(val);
    if (str.includes('"') || str.includes(',') || str.includes('\n')) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };
  const csv = [headers.map(escapeCell).join(','), ...rows.map((r) => r.map(escapeCell).join(','))].join('\n');
  const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function capitalize(str: string): string {
  if (!str) return '';
  return str.charAt(0).toUpperCase() + str.slice(1);
}

export function safeTitleFromAllCaps(name: string): string {
  if (!name) return '';
  const minor = new Set(['de', 'del', 'la', 'las', 'el', 'los', 'y', 'en', 's.a.', 's.a.u.']);
  return name
    .toLowerCase()
    .split(/\s+/)
    .map((word, idx) => {
      if (word === 's.a.' || word === 's.a.u.' || word === 'bcra' || word === 'bna' || word === 'bbva' || word === 'hsbc' || word === 'icbc') {
        return word.toUpperCase();
      }
      if (idx > 0 && minor.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

export const CATEGORY_LABELS: Record<string, string> = {
  dolares: 'Dólares',
  monedas: 'Monedas',
  regional: 'Dólar Latam',
  diputados: 'Diputados',
  senadores: 'Senadores',
  bloques: 'Bloques del Senado',
  plazoFijo: 'Plazo Fijo',
  rendimientos: 'Billeteras y Cripto',
  fci: 'FCI',
  feriados: 'Feriados',
  eventos: 'Eventos Presidenciales',
  apidocs: 'apidocs.ar',
  repos: 'Repositorios',
  personas: 'Central de Deudores BCRA',
};

export const CASA_LABELS: Record<string, string> = {
  oficial: 'Oficial',
  blue: 'Blue',
  bolsa: 'MEP (Bolsa)',
  contadoconliqui: 'CCL',
  mayorista: 'Mayorista',
  cripto: 'Cripto',
  tarjeta: 'Tarjeta',
  solidario: 'Solidario (hist.)',
};

export const MONEDA_LABELS: Record<string, string> = {
  USD: 'Dólar estadounidense',
  EUR: 'Euro',
  BRL: 'Real brasileño',
  CLP: 'Peso chileno',
  UYU: 'Peso uruguayo',
};

export const FERIADO_TIPO_LABELS: Record<string, string> = {
  inamovible: 'Inamovible',
  trasladable: 'Trasladable',
  puente: 'Puente turístico',
  nolaborable: 'No laborable',
};
