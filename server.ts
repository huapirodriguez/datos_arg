import 'dotenv/config';
import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const API_BASE = 'https://api.argentinadatos.com/v1';
const DOLARAPI_BASE = 'https://dolarapi.com/v1';

interface CacheEntry<T> {
  data: T;
  fetchedAt: number;
  ttlMs: number;
}

const cache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown>>();

async function fetchJsonCached<T>(key: string, url: string, ttlMinutes = 15): Promise<T> {
  const now = Date.now();
  const existing = cache.get(key);
  if (existing && now - existing.fetchedAt < existing.ttlMs) {
    return existing.data as T;
  }

  const pending = inflight.get(key);
  if (pending) {
    return pending as Promise<T>;
  }

  const promise = (async () => {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 15000);
      const res = await fetch(url, {
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'User-Agent': 'ArgentinaDatos-Explorer/1.0',
        },
      });
      clearTimeout(timeout);
      if (!res.ok) {
        throw new Error(`HTTP ${res.status} en ${url}`);
      }
      const data = (await res.json()) as T;
      cache.set(key, {
        data,
        fetchedAt: Date.now(),
        ttlMs: ttlMinutes * 60 * 1000,
      });
      return data;
    } catch (err) {
      if (existing) {
        return existing.data as T;
      }
      throw err;
    } finally {
      inflight.delete(key);
    }
  })();

  inflight.set(key, promise);
  return promise;
}

function normalize(value: string | null | undefined): string {
  return (value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

const CASA_NAMES: Record<string, string> = {
  oficial: 'Oficial',
  blue: 'Blue',
  bolsa: 'MEP (Bolsa)',
  contadoconliqui: 'CCL',
  mayorista: 'Mayorista',
  cripto: 'Cripto',
  tarjeta: 'Tarjeta',
  solidario: 'Solidario',
};

const CASA_ORDER = ['oficial', 'blue', 'bolsa', 'contadoconliqui', 'cripto', 'mayorista', 'tarjeta'];

const MONEDA_NAMES: Record<string, string> = {
  USD: 'Dólar estadounidense',
  EUR: 'Euro',
  BRL: 'Real brasileño',
  CLP: 'Peso chileno',
  UYU: 'Peso uruguayo',
};

interface RawDolarHist {
  casa: string;
  compra: number | null;
  venta: number | null;
  fecha: string;
}

interface RawDolarApi {
  casa: string;
  nombre: string;
  compra: number | null;
  venta: number | null;
  fechaActualizacion: string;
}

interface RawMoneda {
  moneda: string;
  casa: string;
  compra: number | null;
  venta: number | null;
  fecha: string;
}

interface RawIndex {
  fecha: string;
  valor: number;
}

interface RawPlazoFijo {
  entidad: string;
  logo: string | null;
  tnaClientes: number;
  tnaNoClientes: number;
  enlace: string | null;
  tasas: Array<{
    montoMinimo: number | null;
    montoMaximo: number | null;
    plazoMinDias: number;
    plazoMaxDias: number;
    tna: number;
  }>;
}

interface RawRendimiento {
  entidad: string;
  retiroUsdBancario: boolean;
  rendimientos: Array<{
    moneda: string;
    apy: number;
    fecha: string;
    bonusValue?: number;
    bonusThreshold?: number | null;
  }>;
}

interface RawFci {
  fondo: string;
  horizonte: string | null;
  fecha: string;
  vcp: number | null;
  ccp: number | null;
  patrimonio: number | null;
}

interface RawDiputado {
  id: string;
  nombre: string;
  apellido: string;
  provincia: string;
  bloque: string;
  banca: number | null;
  foto: string | null;
  genero: string;
  juramentoFecha: string;
  ceseFecha: string | null;
  periodoMandato?: { inicio?: string | null; fin?: string | null } | null;
}

interface RawSenador {
  id: string;
  nombre: string;
  provincia: string;
  bloque: string | null;
  partido: string | null;
  email: string | null;
  telefono: string | null;
  foto: string | null;
  observaciones: string | null;
  periodoLegal?: { inicio?: string | null; fin?: string | null } | null;
  periodoReal?: { inicio?: string | null; fin?: string | null } | null;
  redes: Record<string, string> | Array<{ tipo?: string; url?: string }> | null;
}

interface RawBloque {
  id: string;
  nombre: string;
  presidente: string | null;
  integrantes: number;
  senadores: Array<{ id: string; nombre: string }>;
  gasto?: {
    agentes?: number;
    brutoMensualEstimado?: number;
    brutoMensualConAdicionalFuncion?: number;
  } | null;
}

interface RawFeriado {
  fecha: string;
  tipo: string;
  nombre: string;
}

interface RawEvento {
  fecha: string;
  tipo: string;
  evento: string;
}

function getCutoffDate(range: string): string | null {
  const now = new Date();
  const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  switch (range) {
    case '1m':
      d.setUTCMonth(d.getUTCMonth() - 1);
      break;
    case '3m':
      d.setUTCMonth(d.getUTCMonth() - 3);
      break;
    case '6m':
      d.setUTCMonth(d.getUTCMonth() - 6);
      break;
    case '1y':
      d.setUTCFullYear(d.getUTCFullYear() - 1);
      break;
    case '2y':
      d.setUTCFullYear(d.getUTCFullYear() - 2);
      break;
    case '5y':
      d.setUTCFullYear(d.getUTCFullYear() - 5);
      break;
    case '10y':
      d.setUTCFullYear(d.getUTCFullYear() - 10);
      break;
    case 'all':
      return null;
    default:
      d.setUTCFullYear(d.getUTCFullYear() - 1);
  }
  return d.toISOString().slice(0, 10);
}

function downsample<T>(arr: T[], maxPoints = 260): T[] {
  if (arr.length <= maxPoints) return arr;
  const step = (arr.length - 1) / (maxPoints - 1);
  const result: T[] = [];
  for (let i = 0; i < maxPoints; i++) {
    result.push(arr[Math.round(i * step)]);
  }
  return result;
}

async function getLatestDolaresAndMonedas() {
  const [dolaresHist, monedasRaw, dolarApiRes] = await Promise.all([
    fetchJsonCached<RawDolarHist[]>('dolares_hist', `${API_BASE}/cotizaciones/dolares`, 15),
    fetchJsonCached<RawMoneda[]>('monedas_hist', `${API_BASE}/cotizaciones`, 30),
    fetchJsonCached<RawDolarApi[]>('dolarapi_live', `${DOLARAPI_BASE}/dolares`, 5).catch(() => null),
  ]);

  const byCasa = new Map<string, { casa: string; nombre: string; compra: number | null; venta: number | null; fecha: string }>();

  for (const row of dolaresHist) {
    if (!CASA_ORDER.includes(row.casa)) continue;
    const prev = byCasa.get(row.casa);
    if (!prev || row.fecha >= prev.fecha) {
      byCasa.set(row.casa, {
        casa: row.casa,
        nombre: CASA_NAMES[row.casa] ?? row.casa,
        compra: row.compra,
        venta: row.venta,
        fecha: row.fecha,
      });
    }
  }

  if (Array.isArray(dolarApiRes)) {
    for (const row of dolarApiRes) {
      if (!CASA_ORDER.includes(row.casa)) continue;
      const fecha = row.fechaActualizacion ? row.fechaActualizacion.slice(0, 10) : '';
      const prev = byCasa.get(row.casa);
      if (!prev || fecha >= prev.fecha) {
        byCasa.set(row.casa, {
          casa: row.casa,
          nombre: CASA_NAMES[row.casa] ?? row.nombre,
          compra: row.compra,
          venta: row.venta,
          fecha: fecha || prev?.fecha || '',
        });
      }
    }
  }

  const oficialVenta = byCasa.get('oficial')?.venta ?? null;
  const dolares = CASA_ORDER.filter((c) => byCasa.has(c)).map((casa) => {
    const item = byCasa.get(casa)!;
    const brechaOficial =
      casa !== 'oficial' && oficialVenta && item.venta
        ? ((item.venta - oficialVenta) / oficialVenta) * 100
        : null;
    const spread = item.venta !== null && item.compra !== null ? item.venta - item.compra : null;
    return {
      ...item,
      brechaOficial,
      spread,
    };
  });

  const byMoneda = new Map<string, RawMoneda>();
  for (const row of monedasRaw) {
    const prev = byMoneda.get(row.moneda);
    if (!prev || row.fecha >= prev.fecha) {
      byMoneda.set(row.moneda, row);
    }
  }

  const monedas = Array.from(byMoneda.values())
    .sort((a, b) => a.moneda.localeCompare(b.moneda))
    .map((m) => ({
      moneda: m.moneda,
      nombre: MONEDA_NAMES[m.moneda] ?? m.moneda,
      compra: m.compra,
      venta: m.venta,
      fecha: m.fecha,
    }));

  return { dolares, monedas, dolaresHist };
}

function buildDolarHistory(dolaresHist: RawDolarHist[], range: string) {
  const cutoff = getCutoffDate(range);
  const byDate = new Map<
    string,
    {
      fecha: string;
      oficial: number | null;
      blue: number | null;
      bolsa: number | null;
      contadoconliqui: number | null;
      mayorista: number | null;
      cripto: number | null;
      tarjeta: number | null;
    }
  >();

  for (const row of dolaresHist) {
    if (cutoff && row.fecha < cutoff) continue;
    if (!CASA_ORDER.includes(row.casa)) continue;
    let entry = byDate.get(row.fecha);
    if (!entry) {
      entry = {
        fecha: row.fecha,
        oficial: null,
        blue: null,
        bolsa: null,
        contadoconliqui: null,
        mayorista: null,
        cripto: null,
        tarjeta: null,
      };
      byDate.set(row.fecha, entry);
    }
    const casaKey = row.casa as keyof Omit<typeof entry, 'fecha'>;
    if (casaKey in entry && typeof row.venta === 'number') {
      entry[casaKey] = row.venta;
    }
  }

  const sorted = Array.from(byDate.values()).sort((a, b) => a.fecha.localeCompare(b.fecha));
  return downsample(sorted, 240);
}

async function getDiputadosNormalized() {
  const raw = await fetchJsonCached<RawDiputado[]>('diputados', `${API_BASE}/diputados/diputados`, 60);
  const nowIso = new Date().toISOString();
  return raw.map((d) => {
    const vigente = !d.ceseFecha || d.ceseFecha >= nowIso;
    const nombreCompleto = [d.apellido, d.nombre].filter(Boolean).join(', ') || 'Sin nombre';
    return {
      id: d.id,
      nombre: d.nombre ?? '',
      apellido: d.apellido ?? '',
      nombreCompleto,
      provincia: d.provincia || 'Sin especificar',
      bloque: d.bloque || 'Sin bloque',
      banca: d.banca ?? null,
      foto: d.foto ?? null,
      genero: d.genero ?? '',
      juramentoFecha: d.juramentoFecha ?? '',
      ceseFecha: d.ceseFecha ?? null,
      periodoInicio: d.periodoMandato?.inicio ?? null,
      periodoFin: d.periodoMandato?.fin ?? null,
      vigente,
    };
  });
}

async function getSenadoresNormalized() {
  const raw = await fetchJsonCached<RawSenador[]>('senadores', `${API_BASE}/senado/senadores`, 60);
  return raw.map((s) => {
    const vigente = !s.periodoReal?.fin;
    return {
      id: s.id,
      nombre: s.nombre || 'Sin nombre',
      provincia: s.provincia || 'Sin especificar',
      bloque: s.bloque || 'Sin bloque',
      partido: s.partido || 'Sin especificar',
      email: s.email ?? null,
      telefono: s.telefono ?? null,
      foto: s.foto ?? null,
      observaciones: s.observaciones ?? null,
      periodoInicio: s.periodoLegal?.inicio ?? null,
      periodoFin: s.periodoLegal?.fin ?? null,
      periodoRealFin: s.periodoReal?.fin ?? null,
      redes: s.redes ?? null,
      vigente,
    };
  });
}

const RAW_PREVIEW_WHITELIST: Record<string, string> = {
  dolares_blue: `${API_BASE}/cotizaciones/dolares/blue`,
  dolarapi: `${DOLARAPI_BASE}/dolares`,
  monedas: `${API_BASE}/cotizaciones`,
  inflacion: `${API_BASE}/finanzas/indices/inflacion`,
  inflacion_interanual: `${API_BASE}/finanzas/indices/inflacionInteranual`,
  riesgo_pais: `${API_BASE}/finanzas/indices/riesgo-pais/ultimo`,
  uva: `${API_BASE}/finanzas/indices/uva`,
  cer: `${API_BASE}/finanzas/indices/cer`,
  plazo_fijo: `${API_BASE}/finanzas/tasas/plazoFijo`,
  depositos_30: `${API_BASE}/finanzas/tasas/depositos30Dias`,
  rendimientos: `${API_BASE}/finanzas/rendimientos`,
  fci_mercado_dinero: `${API_BASE}/finanzas/fci/mercadoDinero/ultimo`,
  fci_renta_fija: `${API_BASE}/finanzas/fci/rentaFija/ultimo`,
  senadores: `${API_BASE}/senado/senadores`,
  senado_bloques: `${API_BASE}/senado/bloques`,
  diputados: `${API_BASE}/diputados/diputados`,
  feriados_2026: `${API_BASE}/feriados/2026`,
  eventos_presidenciales: `${API_BASE}/eventos/presidenciales`,
};

async function startServer() {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, timestamp: new Date().toISOString() });
  });

  app.get('/api/overview', async (_req, res) => {
    try {
      const currentYear = new Date().getUTCFullYear();
      const [
        cotData,
        inflacion,
        inflacionInteranual,
        riesgoPais,
        uva,
        cer,
        depositos30,
        feriadosThisYear,
        feriadosNextYear,
        plazoFijo,
        diputados,
        senadores,
        bloques,
      ] = await Promise.all([
        getLatestDolaresAndMonedas(),
        fetchJsonCached<RawIndex[]>('inflacion', `${API_BASE}/finanzas/indices/inflacion`, 60),
        fetchJsonCached<RawIndex[]>('inflacion_ia', `${API_BASE}/finanzas/indices/inflacionInteranual`, 60),
        fetchJsonCached<RawIndex[]>('riesgo_pais', `${API_BASE}/finanzas/indices/riesgo-pais`, 30),
        fetchJsonCached<RawIndex[]>('uva', `${API_BASE}/finanzas/indices/uva`, 60),
        fetchJsonCached<RawIndex[]>('cer', `${API_BASE}/finanzas/indices/cer`, 60),
        fetchJsonCached<RawIndex[]>('depositos30', `${API_BASE}/finanzas/tasas/depositos30Dias`, 60),
        fetchJsonCached<RawFeriado[]>(`feriados_${currentYear}`, `${API_BASE}/feriados/${currentYear}`, 360).catch(() => []),
        fetchJsonCached<RawFeriado[]>(`feriados_${currentYear + 1}`, `${API_BASE}/feriados/${currentYear + 1}`, 360).catch(() => []),
        fetchJsonCached<RawPlazoFijo[]>('plazo_fijo', `${API_BASE}/finanzas/tasas/plazoFijo`, 60).catch(() => []),
        getDiputadosNormalized().catch(() => []),
        getSenadoresNormalized().catch(() => []),
        fetchJsonCached<RawBloque[]>('senado_bloques', `${API_BASE}/senado/bloques`, 60).catch(() => []),
      ]);

      const todayIso = new Date().toISOString().slice(0, 10);
      const proximosFeriados = [...feriadosThisYear, ...feriadosNextYear]
        .filter((f) => f.fecha >= todayIso)
        .sort((a, b) => a.fecha.localeCompare(b.fecha))
        .slice(0, 5);

      const bestBank = [...plazoFijo]
        .filter((b) => typeof b.tnaClientes === 'number' && b.tnaClientes > 0)
        .sort((a, b) => b.tnaClientes - a.tnaClientes)[0];

      res.json({
        updatedAt: new Date().toISOString(),
        dolares: cotData.dolares,
        monedas: cotData.monedas,
        dolaresHistory: buildDolarHistory(cotData.dolaresHist, '6m'),
        inflacionMensualUltimo: inflacion.at(-1) ?? null,
        inflacionMensualAnterior: inflacion.at(-2) ?? null,
        inflacionInteranualUltimo: inflacionInteranual.at(-1) ?? null,
        inflacionReciente: inflacion.slice(-24),
        riesgoPaisUltimo: riesgoPais.at(-1) ?? null,
        riesgoPaisAnterior: riesgoPais.at(-2) ?? null,
        riesgoPaisReciente: riesgoPais.slice(-90),
        uvaUltimo: uva.at(-1) ?? null,
        cerUltimo: cer.at(-1) ?? null,
        depositos30DiasUltimo: depositos30.at(-1) ?? null,
        proximosFeriados,
        congresoResumen: {
          senadoresVigentes: senadores.filter((s) => s.vigente).length,
          senadoresHistoricos: senadores.length,
          diputadosVigentes: diputados.filter((d) => d.vigente).length,
          diputadosHistoricos: diputados.length,
          bloquesSenado: bloques.length,
        },
        mejorPlazoFijo: bestBank ? { entidad: bestBank.entidad, tnaClientes: bestBank.tnaClientes } : null,
      });
    } catch (err) {
      console.error('Error in /api/overview:', err);
      res.status(502).json({ error: 'No se pudieron obtener los datos de ArgentinaDatos.' });
    }
  });

  app.get('/api/dolares/latest', async (_req, res) => {
    try {
      const { dolares, monedas } = await getLatestDolaresAndMonedas();
      res.json({ updatedAt: new Date().toISOString(), dolares, monedas });
    } catch (err) {
      console.error('Error in /api/dolares/latest:', err);
      res.status(502).json({ error: 'Error al consultar cotizaciones.' });
    }
  });

  app.get('/api/dolares/history', async (req, res) => {
    try {
      const range = typeof req.query.range === 'string' ? req.query.range : '1y';
      const dolaresHist = await fetchJsonCached<RawDolarHist[]>('dolares_hist', `${API_BASE}/cotizaciones/dolares`, 15);
      res.json({
        range,
        series: buildDolarHistory(dolaresHist, range),
      });
    } catch (err) {
      console.error('Error in /api/dolares/history:', err);
      res.status(502).json({ error: 'Error al consultar el histórico de dólares.' });
    }
  });

  app.get('/api/economia', async (req, res) => {
    try {
      const range = typeof req.query.range === 'string' ? req.query.range : '2y';
      const cutoff = getCutoffDate(range);
      const [inflacion, inflacionInteranual, riesgoPais, uva, cer] = await Promise.all([
        fetchJsonCached<RawIndex[]>('inflacion', `${API_BASE}/finanzas/indices/inflacion`, 60),
        fetchJsonCached<RawIndex[]>('inflacion_ia', `${API_BASE}/finanzas/indices/inflacionInteranual`, 60),
        fetchJsonCached<RawIndex[]>('riesgo_pais', `${API_BASE}/finanzas/indices/riesgo-pais`, 30),
        fetchJsonCached<RawIndex[]>('uva', `${API_BASE}/finanzas/indices/uva`, 60),
        fetchJsonCached<RawIndex[]>('cer', `${API_BASE}/finanzas/indices/cer`, 60),
      ]);

      const filterByRange = (arr: RawIndex[]) => {
        const filtered = cutoff ? arr.filter((p) => p.fecha >= cutoff) : arr;
        return downsample(filtered, 220);
      };

      res.json({
        updatedAt: new Date().toISOString(),
        latest: {
          inflacionMensual: inflacion.at(-1) ?? null,
          inflacionInteranual: inflacionInteranual.at(-1) ?? null,
          riesgoPais: riesgoPais.at(-1) ?? null,
          uva: uva.at(-1) ?? null,
          cer: cer.at(-1) ?? null,
        },
        inflacion: filterByRange(inflacion),
        inflacionInteranual: filterByRange(inflacionInteranual),
        riesgoPais: filterByRange(riesgoPais),
        uva: filterByRange(uva),
        cer: filterByRange(cer),
      });
    } catch (err) {
      console.error('Error in /api/economia:', err);
      res.status(502).json({ error: 'Error al consultar índices económicos.' });
    }
  });

  app.get('/api/finanzas/plazo-fijo', async (_req, res) => {
    try {
      const [bancosRaw, depositos30] = await Promise.all([
        fetchJsonCached<RawPlazoFijo[]>('plazo_fijo', `${API_BASE}/finanzas/tasas/plazoFijo`, 60),
        fetchJsonCached<RawIndex[]>('depositos30', `${API_BASE}/finanzas/tasas/depositos30Dias`, 60),
      ]);

      const bancos = bancosRaw
        .map((b) => ({
          ...b,
          logo: b.logo ? b.logo.replace(/^http:\/\//i, 'https://') : null,
        }))
        .sort((a, b) => (b.tnaClientes || 0) - (a.tnaClientes || 0));

      res.json({
        updatedAt: new Date().toISOString(),
        bancos,
        depositos30Dias: downsample(depositos30.slice(-365), 180),
      });
    } catch (err) {
      console.error('Error in /api/finanzas/plazo-fijo:', err);
      res.status(502).json({ error: 'Error al consultar tasas de plazo fijo.' });
    }
  });

  app.get('/api/finanzas/rendimientos', async (_req, res) => {
    try {
      const rendimientos = await fetchJsonCached<RawRendimiento[]>(
        'rendimientos',
        `${API_BASE}/finanzas/rendimientos`,
        30,
      );
      res.json({
        updatedAt: new Date().toISOString(),
        entidades: rendimientos,
      });
    } catch (err) {
      console.error('Error in /api/finanzas/rendimientos:', err);
      res.status(502).json({ error: 'Error al consultar rendimientos de billeteras.' });
    }
  });

  app.get('/api/finanzas/fci', async (req, res) => {
    try {
      const allowedCategories = new Set(['mercadoDinero', 'rentaFija', 'rentaVariable', 'rentaMixta']);
      const categoriaRaw = typeof req.query.categoria === 'string' ? req.query.categoria : 'mercadoDinero';
      const categoria = allowedCategories.has(categoriaRaw) ? categoriaRaw : 'mercadoDinero';
      const q = normalize(typeof req.query.q === 'string' ? req.query.q : '');
      const sort = typeof req.query.sort === 'string' ? req.query.sort : 'patrimonio';
      const dir = req.query.dir === 'asc' ? 1 : -1;
      const limit = Math.min(Math.max(Number(req.query.limit) || 100, 10), 400);

      const raw = await fetchJsonCached<RawFci[]>(
        `fci_${categoria}`,
        `${API_BASE}/finanzas/fci/${categoria}/ultimo`,
        60,
      );

      const filtered = q
        ? raw.filter((f) => normalize(f.fondo).includes(q) || normalize(f.horizonte).includes(q))
        : raw;

      const sorted = [...filtered].sort((a, b) => {
        if (sort === 'nombre') return dir * a.fondo.localeCompare(b.fondo, 'es');
        if (sort === 'vcp') return dir * ((a.vcp ?? 0) - (b.vcp ?? 0));
        return dir * ((a.patrimonio ?? 0) - (b.patrimonio ?? 0));
      });

      const totalPatrimonio = filtered.reduce((acc, f) => acc + (typeof f.patrimonio === 'number' ? f.patrimonio : 0), 0);

      res.json({
        updatedAt: new Date().toISOString(),
        categoria,
        total: raw.length,
        filteredCount: filtered.length,
        totalPatrimonio,
        items: sorted.slice(0, limit),
      });
    } catch (err) {
      console.error('Error in /api/finanzas/fci:', err);
      res.status(502).json({ error: 'Error al consultar Fondos Comunes de Inversión.' });
    }
  });

  app.get('/api/congreso/diputados', async (req, res) => {
    try {
      const scope = req.query.scope === 'todos' ? 'todos' : 'vigentes';
      const q = normalize(typeof req.query.q === 'string' ? req.query.q : '');
      const provincia = typeof req.query.provincia === 'string' ? req.query.provincia : '';
      const bloque = typeof req.query.bloque === 'string' ? req.query.bloque : '';

      const all = await getDiputadosNormalized();
      const vigentesCount = all.filter((d) => d.vigente).length;
      const base = scope === 'vigentes' ? all.filter((d) => d.vigente) : all;

      const provincias = Array.from(new Set(base.map((d) => d.provincia))).sort((a, b) => a.localeCompare(b, 'es'));
      const bloques = Array.from(new Set(base.map((d) => d.bloque))).sort((a, b) => a.localeCompare(b, 'es'));

      const filtered = base.filter((d) => {
        if (provincia && d.provincia !== provincia) return false;
        if (bloque && d.bloque !== bloque) return false;
        if (q) {
          const hay = normalize(`${d.nombreCompleto} ${d.nombre} ${d.apellido} ${d.provincia} ${d.bloque}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const bloqueCounts = new Map<string, number>();
      for (const d of base) {
        bloqueCounts.set(d.bloque, (bloqueCounts.get(d.bloque) ?? 0) + 1);
      }
      const bloqueBreakdown = Array.from(bloqueCounts.entries())
        .map(([b, count]) => ({ bloque: b, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 12);

      res.json({
        updatedAt: new Date().toISOString(),
        total: all.length,
        vigentesCount,
        filteredCount: filtered.length,
        provincias,
        bloques,
        bloqueBreakdown,
        items: filtered
          .sort((a, b) => a.nombreCompleto.localeCompare(b.nombreCompleto, 'es'))
          .slice(0, 500),
      });
    } catch (err) {
      console.error('Error in /api/congreso/diputados:', err);
      res.status(502).json({ error: 'Error al consultar la nómina de diputados.' });
    }
  });

  app.get('/api/congreso/senadores', async (req, res) => {
    try {
      const scope = req.query.scope === 'todos' ? 'todos' : 'vigentes';
      const q = normalize(typeof req.query.q === 'string' ? req.query.q : '');
      const provincia = typeof req.query.provincia === 'string' ? req.query.provincia : '';
      const bloque = typeof req.query.bloque === 'string' ? req.query.bloque : '';

      const all = await getSenadoresNormalized();
      const vigentesCount = all.filter((s) => s.vigente).length;
      const base = scope === 'vigentes' ? all.filter((s) => s.vigente) : all;

      const provincias = Array.from(new Set(base.map((s) => s.provincia))).sort((a, b) => a.localeCompare(b, 'es'));
      const bloques = Array.from(new Set(base.map((s) => s.bloque))).sort((a, b) => a.localeCompare(b, 'es'));

      const filtered = base.filter((s) => {
        if (provincia && s.provincia !== provincia) return false;
        if (bloque && s.bloque !== bloque) return false;
        if (q) {
          const hay = normalize(`${s.nombre} ${s.provincia} ${s.bloque} ${s.partido}`);
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const bloqueCounts = new Map<string, number>();
      for (const s of base) {
        bloqueCounts.set(s.bloque, (bloqueCounts.get(s.bloque) ?? 0) + 1);
      }
      const bloqueBreakdown = Array.from(bloqueCounts.entries())
        .map(([b, count]) => ({ bloque: b, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 12);

      res.json({
        updatedAt: new Date().toISOString(),
        total: all.length,
        vigentesCount,
        filteredCount: filtered.length,
        provincias,
        bloques,
        bloqueBreakdown,
        items: filtered
          .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'))
          .slice(0, 500),
      });
    } catch (err) {
      console.error('Error in /api/congreso/senadores:', err);
      res.status(502).json({ error: 'Error al consultar la nómina de senadores.' });
    }
  });

  app.get('/api/congreso/bloques', async (_req, res) => {
    try {
      const raw = await fetchJsonCached<RawBloque[]>('senado_bloques', `${API_BASE}/senado/bloques`, 60);
      const bloques = raw
        .map((b) => ({
          id: b.id,
          nombre: b.nombre,
          presidente: b.presidente ?? null,
          integrantes: b.integrantes ?? b.senadores?.length ?? 0,
          senadores: b.senadores ?? [],
          agentes: b.gasto?.agentes ?? 0,
          brutoMensualEstimado: b.gasto?.brutoMensualEstimado ?? 0,
          brutoMensualConAdicionalFuncion: b.gasto?.brutoMensualConAdicionalFuncion ?? 0,
        }))
        .sort((a, b) => b.integrantes - a.integrantes);
      res.json({ updatedAt: new Date().toISOString(), bloques });
    } catch (err) {
      console.error('Error in /api/congreso/bloques:', err);
      res.status(502).json({ error: 'Error al consultar los bloques del Senado.' });
    }
  });

  app.get('/api/calendario/feriados', async (req, res) => {
    try {
      const yearNum = Number(req.query.year) || new Date().getUTCFullYear();
      const safeYear = Math.min(Math.max(yearNum, 2016), 2030);
      const feriados = await fetchJsonCached<RawFeriado[]>(
        `feriados_${safeYear}`,
        `${API_BASE}/feriados/${safeYear}`,
        360,
      );
      res.json({ updatedAt: new Date().toISOString(), year: safeYear, feriados });
    } catch (err) {
      console.error('Error in /api/calendario/feriados:', err);
      res.status(502).json({ error: 'Error al consultar los feriados nacionales.' });
    }
  });

  app.get('/api/calendario/eventos', async (_req, res) => {
    try {
      const eventos = await fetchJsonCached<RawEvento[]>(
        'eventos_presidenciales',
        `${API_BASE}/eventos/presidenciales`,
        360,
      );
      res.json({
        updatedAt: new Date().toISOString(),
        eventos: [...eventos].sort((a, b) => b.fecha.localeCompare(a.fecha)),
      });
    } catch (err) {
      console.error('Error in /api/calendario/eventos:', err);
      res.status(502).json({ error: 'Error al consultar eventos presidenciales.' });
    }
  });

  app.get('/api/search', async (req, res) => {
    try {
      const rawQ = typeof req.query.q === 'string' ? req.query.q.trim() : '';
      const q = normalize(rawQ);
      if (!q || q.length < 2) {
        return res.json({ query: rawQ, total: 0, results: [], groupedCounts: {} });
      }

      const currentYear = new Date().getUTCFullYear();
      const [
        cotData,
        diputados,
        senadores,
        bloques,
        plazoFijo,
        rendimientos,
        fciMm,
        feriados,
        eventos,
        regional,
        apidocs,
        ecosystem,
      ] = await Promise.all([
        getLatestDolaresAndMonedas().catch(() => ({ dolares: [], monedas: [], dolaresHist: [] })),
        getDiputadosNormalized().catch(() => []),
        getSenadoresNormalized().catch(() => []),
        fetchJsonCached<RawBloque[]>('senado_bloques', `${API_BASE}/senado/bloques`, 60).catch(() => []),
        fetchJsonCached<RawPlazoFijo[]>('plazo_fijo', `${API_BASE}/finanzas/tasas/plazoFijo`, 60).catch(() => []),
        fetchJsonCached<RawRendimiento[]>('rendimientos', `${API_BASE}/finanzas/rendimientos`, 30).catch(() => []),
        fetchJsonCached<RawFci[]>('fci_mercadoDinero', `${API_BASE}/finanzas/fci/mercadoDinero/ultimo`, 60).catch(() => []),
        fetchJsonCached<RawFeriado[]>(`feriados_${currentYear}`, `${API_BASE}/feriados/${currentYear}`, 360).catch(() => []),
        fetchJsonCached<RawEvento[]>('eventos_presidenciales', `${API_BASE}/eventos/presidenciales`, 360).catch(() => []),
        getRegionalDolarApi().catch(() => []),
        getApiDocsCatalog().catch(() => []),
        getEcosystemRepos().catch(() => []),
      ]);

      const results: Array<{
        id: string;
        category: string;
        title: string;
        subtitle: string;
        valueText?: string;
        section: string;
        subTab?: string;
        queryHint?: string;
        recordId?: string;
      }> = [];

      // 1. Dólares
      for (const d of cotData.dolares) {
        if (normalize(`dolar ${d.casa} ${d.nombre}`).includes(q)) {
          results.push({
            id: `dolar-${d.casa}`,
            category: 'dolares',
            title: `Dólar ${d.nombre}`,
            subtitle: `Compra / Venta · ${d.fecha}`,
            valueText: d.venta ? `$${d.venta.toLocaleString('es-AR')}` : undefined,
            section: 'cotizaciones',
            queryHint: d.casa,
          });
        }
      }

      // 2. Monedas
      for (const m of cotData.monedas) {
        if (normalize(`${m.moneda} ${m.nombre} moneda cotizacion`).includes(q)) {
          results.push({
            id: `moneda-${m.moneda}`,
            category: 'monedas',
            title: `${m.moneda} — ${m.nombre}`,
            subtitle: `Tipo de cambio oficial · ${m.fecha}`,
            valueText: m.venta ? `$${m.venta.toLocaleString('es-AR')}` : undefined,
            section: 'cotizaciones',
            queryHint: m.moneda,
          });
        }
      }

      // 3. Diputados (prioritize vigentes)
      const dipMatches = diputados
        .filter((d) => normalize(`${d.nombreCompleto} ${d.nombre} ${d.apellido} ${d.provincia} ${d.bloque} diputado`).includes(q))
        .sort((a, b) => Number(b.vigente) - Number(a.vigente))
        .slice(0, 8);
      for (const d of dipMatches) {
        results.push({
          id: `dip-${d.id}`,
          category: 'diputados',
          title: d.nombreCompleto,
          subtitle: `${d.provincia} · ${d.bloque} · ${d.vigente ? 'Vigente' : 'Histórico'}`,
          section: 'congreso',
          subTab: 'diputados',
          queryHint: d.apellido || d.nombreCompleto,
          recordId: d.id,
        });
      }

      // 4. Senadores (prioritize vigentes)
      const senMatches = senadores
        .filter((s) => normalize(`${s.nombre} ${s.provincia} ${s.bloque} ${s.partido} senador`).includes(q))
        .sort((a, b) => Number(b.vigente) - Number(a.vigente))
        .slice(0, 8);
      for (const s of senMatches) {
        results.push({
          id: `sen-${s.id}`,
          category: 'senadores',
          title: s.nombre,
          subtitle: `${s.provincia} · ${s.bloque} · ${s.vigente ? 'Vigente' : 'Histórico'}`,
          section: 'congreso',
          subTab: 'senadores',
          queryHint: s.nombre,
          recordId: s.id,
        });
      }

      // 5. Bloques del Senado
      for (const b of bloques) {
        if (normalize(`${b.nombre} ${b.presidente ?? ''} bloque senado`).includes(q)) {
          results.push({
            id: `bloque-${b.id}`,
            category: 'bloques',
            title: b.nombre,
            subtitle: `Senado · Pres.: ${b.presidente || 'Sin dato'}`,
            valueText: `${b.integrantes} bancas`,
            section: 'congreso',
            subTab: 'bloques',
            queryHint: b.nombre,
          });
        }
      }

      // 6. Bancos Plazo Fijo
      const bankMatches = plazoFijo
        .filter((b) => normalize(`${b.entidad} banco plazo fijo`).includes(q))
        .slice(0, 6);
      for (const b of bankMatches) {
        results.push({
          id: `pf-${b.entidad}`,
          category: 'plazoFijo',
          title: b.entidad,
          subtitle: 'Plazo fijo en pesos · TNA clientes',
          valueText: `${((b.tnaClientes || 0) * 100).toFixed(2)}%`,
          section: 'finanzas',
          subTab: 'plazoFijo',
          queryHint: b.entidad,
        });
      }

      // 7. Rendimientos (billeteras y cripto)
      for (const r of rendimientos) {
        const monedasMatch = r.rendimientos.filter((item) => normalize(item.moneda).includes(q));
        if (normalize(`${r.entidad} billetera rendimiento apy cripto`).includes(q) || monedasMatch.length > 0) {
          const arsYield = r.rendimientos.find((item) => item.moneda === 'ARS');
          const displayYield = arsYield ?? monedasMatch[0] ?? r.rendimientos[0];
          results.push({
            id: `rend-${r.entidad}`,
            category: 'rendimientos',
            title: r.entidad.charAt(0).toUpperCase() + r.entidad.slice(1),
            subtitle: `Billetera / Exchange · ${r.rendimientos.length} activos`,
            valueText: displayYield ? `${displayYield.moneda} ${displayYield.apy}%` : undefined,
            section: 'finanzas',
            subTab: 'rendimientos',
            queryHint: r.entidad,
          });
        }
      }

      // 8. FCI Mercado de Dinero
      const fciMatches = fciMm
        .filter((f) => normalize(`${f.fondo} fci fondo`).includes(q))
        .sort((a, b) => (b.patrimonio ?? 0) - (a.patrimonio ?? 0))
        .slice(0, 6);
      for (const f of fciMatches) {
        results.push({
          id: `fci-${f.fondo}`,
          category: 'fci',
          title: f.fondo,
          subtitle: `Mercado de dinero · ${f.fecha}`,
          valueText: f.vcp ? `VCP $${f.vcp.toLocaleString('es-AR', { maximumFractionDigits: 2 })}` : undefined,
          section: 'finanzas',
          subTab: 'fci',
          queryHint: f.fondo,
        });
      }

      // 9. Feriados
      const feriadoMatches = feriados
        .filter((f) => normalize(`${f.nombre} ${f.tipo} ${f.fecha} feriado`).includes(q))
        .slice(0, 6);
      for (const f of feriadoMatches) {
        results.push({
          id: `fer-${f.fecha}-${f.nombre}`,
          category: 'feriados',
          title: f.nombre,
          subtitle: `Feriado ${f.tipo} · ${f.fecha}`,
          section: 'calendario',
          queryHint: f.nombre,
        });
      }

      // 10. Eventos presidenciales
      const evMatches = eventos
        .filter((e) => normalize(`${e.evento} ${e.tipo} ${e.fecha} presidente eleccion`).includes(q))
        .slice(0, 5);
      for (const e of evMatches) {
        results.push({
          id: `ev-${e.fecha}-${e.evento}`,
          category: 'eventos',
          title: e.evento,
          subtitle: `Evento presidencial (${e.tipo}) · ${e.fecha}`,
          section: 'calendario',
          queryHint: e.evento,
        });
      }

      // 11. Dólar Regional (dolarapi.com)
      for (const country of regional) {
        if (country.code === 'AR') continue;
        if (normalize(`${country.country} ${country.code} ${country.currency} dolarapi latam`).includes(q)) {
          const usd = country.quotes.find((x) => x.moneda === 'USD') ?? country.quotes[0];
          results.push({
            id: `reg-${country.code}`,
            category: 'regional',
            title: `${country.country} (${country.currency})`,
            subtitle: `dolarapi.com · ${country.quotes.length} cotizaciones`,
            valueText: usd
              ? usd.venta !== null
                ? `${usd.venta.toLocaleString('es-AR')} ${country.currency}`
                : usd.promedio !== undefined && usd.promedio !== null
                  ? `${usd.promedio.toLocaleString('es-AR')} ${country.currency}`
                  : undefined
              : undefined,
            section: 'cotizaciones',
            subTab: 'regional',
            queryHint: country.country,
          });
        }
      }

      // 12. apidocs.ar catalog
      const apiDocMatches = apidocs
        .filter((s) => normalize(`${s.name} ${s.description} ${s.tags.join(' ')} ${s.subdomain} apidocs openapi`).includes(q))
        .slice(0, 6);
      for (const s of apiDocMatches) {
        results.push({
          id: `apidoc-${s.subdomain}`,
          category: 'apidocs',
          title: s.name,
          subtitle: `${s.description} · ${s.tags.join(', ')}`,
          section: 'api',
          subTab: 'apidocs',
          queryHint: s.name,
        });
      }

      // 13. Repositorios del ecosistema (incl. Zinga)
      for (const repo of ecosystem) {
        if (normalize(`${repo.slug} ${repo.name} ${repo.description} ${repo.topics.join(' ')} repo github`).includes(q)) {
          results.push({
            id: `repo-${repo.slug}`,
            category: 'repos',
            title: repo.name,
            subtitle: `${repo.roleLabel} · ${repo.description}`,
            section: 'ecosistema',
            queryHint: repo.name,
          });
        }
      }

      // 0. Detección de CUIT/CUIL/CDI (11 dígitos) para Central de Deudores BCRA
      const digitsOnly = rawQ.replace(/\D/g, '');
      if (digitsOnly.length === 11) {
        results.unshift({
          id: `bcra-cuit-${digitsOnly}`,
          category: 'personas',
          title: `Consultar CUIT/CUIL ${digitsOnly.slice(0, 2)}-${digitsOnly.slice(2, 10)}-${digitsOnly.slice(10)}`,
          subtitle: 'Central de Deudores y Cheques Rechazados del BCRA',
          section: 'personas',
          queryHint: digitsOnly,
        });
      }

      const groupedCounts: Record<string, number> = {};
      for (const item of results) {
        groupedCounts[item.category] = (groupedCounts[item.category] ?? 0) + 1;
      }

      res.json({
        query: rawQ,
        total: results.length,
        results,
        groupedCounts,
      });
    } catch (err) {
      console.error('Error in /api/search:', err);
      res.status(502).json({ error: 'Error al realizar la búsqueda global.' });
    }
  });

  app.get('/api/raw-preview', async (req, res) => {
    const key = typeof req.query.endpoint === 'string' ? req.query.endpoint : '';
    const url = RAW_PREVIEW_WHITELIST[key];
    if (!url) {
      return res.status(400).json({ error: 'Endpoint no válido.' });
    }
    try {
      const data = await fetchJsonCached<unknown>(`raw_${key}`, url, 15);
      const isArray = Array.isArray(data);
      const preview = isArray ? (data as unknown[]).slice(-8) : data;
      res.json({
        endpoint: key,
        sourceUrl: url,
        totalRecords: isArray ? (data as unknown[]).length : 1,
        preview,
      });
    } catch (err) {
      console.error('Error in /api/raw-preview:', err);
      res.status(502).json({ error: 'No se pudo obtener la vista previa de la API.' });
    }
  });

  app.get('/api/dolarapi/regional', async (_req, res) => {
    try {
      const countries = await getRegionalDolarApi();
      res.json({ updatedAt: new Date().toISOString(), countries });
    } catch (err) {
      console.error('Error in /api/dolarapi/regional:', err);
      res.status(502).json({ error: 'No se pudieron obtener las cotizaciones regionales de dolarapi.com.' });
    }
  });

  app.get('/api/apidocs', async (_req, res) => {
    try {
      const sites = await getApiDocsCatalog();
      res.json({ updatedAt: new Date().toISOString(), sites });
    } catch (err) {
      console.error('Error in /api/apidocs:', err);
      res.status(502).json({ error: 'No se pudo cargar el catálogo de apidocs.ar.' });
    }
  });

  app.get('/api/ecosystem', async (_req, res) => {
    try {
      const repos = await getEcosystemRepos();
      res.json({ updatedAt: new Date().toISOString(), repos });
    } catch (err) {
      console.error('Error in /api/ecosystem:', err);
      res.status(502).json({ error: 'No se pudo cargar la información de los repositorios.' });
    }
  });

  app.get('/api/bcra/deudores/:cuit', async (req, res) => {
    const cuit = String(req.params.cuit ?? '').replace(/\D/g, '');
    if (!/^\d{11}$/.test(cuit)) {
      return res.status(400).json({ error: 'Ingresá un CUIT, CUIL o CDI válido de 11 dígitos.' });
    }

    const fetchBcra = async (pathSuffix: string): Promise<Record<string, unknown> | null> => {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 12000);
      try {
        const response = await fetch(`https://api.bcra.gob.ar/centraldedeudores/v1.0/${pathSuffix}/${cuit}`, {
          signal: controller.signal,
          headers: { Accept: 'application/json' },
        });
        if (response.status === 404) return null;
        if (!response.ok) {
          throw new Error(`BCRA HTTP ${response.status}`);
        }
        return (await response.json()) as Record<string, unknown>;
      } finally {
        clearTimeout(timeout);
      }
    };

    try {
      const [actualRaw, histRaw, chequesRaw] = await Promise.all([
        fetchBcra('Deudas'),
        fetchBcra('Deudas/Historicas'),
        fetchBcra('Deudas/ChequesRechazados'),
      ]);

      const actualResults = (actualRaw?.results ?? null) as {
        denominacion?: string;
        periodos?: Array<{
          periodo: string;
          entidades?: Array<Record<string, unknown>>;
        }>;
      } | null;

      const histResults = (histRaw?.results ?? null) as {
        denominacion?: string;
        periodos?: Array<{
          periodo: string;
          entidades?: Array<Record<string, unknown>>;
        }>;
      } | null;

      const chequesResults = (chequesRaw?.results ?? null) as {
        denominacion?: string;
        causales?: Array<{
          causal?: string;
          entidades?: Array<{
            detalle?: Array<Record<string, unknown>>;
          }>;
        }>;
      } | null;

      const denominacion =
        actualResults?.denominacion ??
        histResults?.denominacion ??
        chequesResults?.denominacion ??
        null;

      const firstPeriodo = actualResults?.periodos?.[0] ?? null;
      const actualEntidades = (firstPeriodo?.entidades ?? []).map((e) => ({
        entidad: String(e.entidad ?? 'Sin especificar'),
        situacion: typeof e.situacion === 'number' ? e.situacion : 0,
        fechaSit1: typeof e.fechaSit1 === 'string' ? e.fechaSit1 : null,
        montoMiles: typeof e.monto === 'number' ? e.monto : 0,
        diasAtrasoPago: typeof e.diasAtrasoPago === 'number' ? e.diasAtrasoPago : 0,
        refinanciaciones: Boolean(e.refinanciaciones),
        recategorizacionOblig: Boolean(e.recategorizacionOblig),
        situacionJuridica: Boolean(e.situacionJuridica),
        irrecDisposicionTecnica: Boolean(e.irrecDisposicionTecnica),
        enRevision: Boolean(e.enRevision),
        procesoJud: Boolean(e.procesoJud),
      }));

      const totalMiles = actualEntidades.reduce((sum, e) => sum + e.montoMiles, 0);
      const peorSituacion = actualEntidades.reduce((max, e) => Math.max(max, e.situacion), 0);

      const historicas = (histResults?.periodos ?? []).map((p) => {
        const entidades = (p.entidades ?? []).map((e) => ({
          entidad: String(e.entidad ?? 'Sin especificar'),
          situacion: typeof e.situacion === 'number' ? e.situacion : 0,
          montoMiles: typeof e.monto === 'number' ? e.monto : 0,
          enRevision: Boolean(e.enRevision),
          procesoJud: Boolean(e.procesoJud),
        }));
        const pTotal = entidades.reduce((sum, e) => sum + e.montoMiles, 0);
        return {
          periodo: p.periodo,
          totalMiles: pTotal,
          entidades,
        };
      });

      const chequesRechazados: Array<{
        causal: string;
        nroCheque: number;
        fechaRechazo: string;
        monto: number;
        fechaPago: string | null;
        fechaPagoMulta: string | null;
        estadoMulta: string | null;
        ctaPersonal: boolean;
        enRevision: boolean;
        procesoJud: boolean;
      }> = [];
      for (const c of chequesResults?.causales ?? []) {
        const causalName = String(c.causal ?? 'Sin especificar');
        for (const ent of c.entidades ?? []) {
          for (const det of ent.detalle ?? []) {
            chequesRechazados.push({
              causal: causalName,
              nroCheque: typeof det.nroCheque === 'number' ? det.nroCheque : 0,
              fechaRechazo: String(det.fechaRechazo ?? ''),
              monto: typeof det.monto === 'number' ? det.monto : 0,
              fechaPago: typeof det.fechaPago === 'string' ? det.fechaPago : null,
              fechaPagoMulta: typeof det.fechaPagoMulta === 'string' ? det.fechaPagoMulta : null,
              estadoMulta: typeof det.estadoMulta === 'string' ? det.estadoMulta : null,
              ctaPersonal: Boolean(det.ctaPersonal),
              enRevision: Boolean(det.enRevision),
              procesoJud: Boolean(det.procesoJud),
            });
          }
        }
      }

      const encontrado = Boolean(denominacion || firstPeriodo || historicas.length > 0 || chequesRechazados.length > 0);

      res.json({
        identificacion: cuit,
        denominacion,
        encontrado,
        actual: firstPeriodo
          ? {
              periodo: firstPeriodo.periodo,
              entidades: actualEntidades,
              totalMiles,
              peorSituacion,
            }
          : null,
        historicas,
        chequesRechazados,
      });
    } catch (err) {
      console.error('Error in /api/bcra/deudores:', err);
      res.status(502).json({ error: 'No se pudo consultar la Central de Deudores del BCRA en este momento.' });
    }
  });

  app.get('/api/arca/status', (_req, res) => {
    const token = process.env.AFIP_SDK_ACCESS_TOKEN?.trim();
    const env = process.env.AFIP_ENV === 'dev' ? 'dev' : 'prod';
    const cuitRepresentada = (process.env.AFIP_CUIT ?? '').replace(/\D/g, '') || (env === 'dev' ? '20409378472' : '');
    res.json({
      configured: Boolean(token && /^\d{11}$/.test(cuitRepresentada)),
      environment: env,
    });
  });

  app.get('/api/arca/padron/:cuit', async (req, res) => {
    const cuit = String(req.params.cuit ?? '').replace(/\D/g, '');
    if (!/^\d{11}$/.test(cuit)) {
      return res.status(400).json({ error: 'Ingresá un CUIT, CUIL o CDI válido de 11 dígitos.' });
    }

    const accessToken = process.env.AFIP_SDK_ACCESS_TOKEN?.trim();
    const environment: 'dev' | 'prod' = process.env.AFIP_ENV === 'dev' ? 'dev' : 'prod';
    const cuitRepresentada =
      (process.env.AFIP_CUIT ?? '').replace(/\D/g, '') ||
      (environment === 'dev' ? '20409378472' : '');

    if (!accessToken || !/^\d{11}$/.test(cuitRepresentada)) {
      return res.status(503).json({
        configured: false,
        error:
          'La integración con ARCA aún no está configurada en el servidor. Definí AFIP_SDK_ACCESS_TOKEN y AFIP_CUIT en las variables de entorno.',
      });
    }

    try {
      const taCacheKey = `afip_ta_${environment}_${cuitRepresentada}`;
      let ta = cache.get(taCacheKey)?.data as { token: string; sign: string } | undefined;
      const existingTa = cache.get(taCacheKey);
      if (!existingTa || Date.now() - existingTa.fetchedAt >= existingTa.ttlMs) {
        const authRes = await fetch('https://app.afipsdk.com/api/v1/afip/auth', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({
            environment,
            tax_id: cuitRepresentada,
            wsid: 'ws_sr_constancia_inscripcion',
          }),
          signal: AbortSignal.timeout(15000),
        });
        if (!authRes.ok) {
          const errText = await authRes.text().catch(() => '');
          console.error('ARCA auth error:', authRes.status, errText.slice(0, 300));
          return res.status(502).json({
            error: 'No se pudo autenticar con ARCA (Afip SDK). Verificá AFIP_SDK_ACCESS_TOKEN, AFIP_CUIT y AFIP_ENV.',
          });
        }
        const authJson = (await authRes.json()) as { token?: string; sign?: string };
        if (!authJson.token || !authJson.sign) {
          return res.status(502).json({ error: 'Respuesta de autenticación incompleta de ARCA.' });
        }
        ta = { token: authJson.token, sign: authJson.sign };
        cache.set(taCacheKey, {
          data: ta,
          fetchedAt: Date.now(),
          ttlMs: 10 * 60 * 60 * 1000,
        });
      }

      const dataRes = await fetch('https://app.afipsdk.com/api/v1/afip/requests', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({
          environment,
          method: 'getPersona_v2',
          wsid: 'ws_sr_constancia_inscripcion',
          params: {
            token: ta!.token,
            sign: ta!.sign,
            cuitRepresentada,
            idPersona: Number(cuit),
          },
        }),
        signal: AbortSignal.timeout(15000),
      });

      if (!dataRes.ok) {
        const errText = await dataRes.text().catch(() => '');
        console.error('ARCA request error:', dataRes.status, errText.slice(0, 300));
        return res.status(502).json({ error: 'No se pudo obtener la constancia de ARCA para ese CUIT.' });
      }

      const raw = (await dataRes.json()) as Record<string, unknown>;
      const persona = (raw.personaReturn ?? raw) as Record<string, unknown>;
      const dg = (persona.datosGenerales ?? null) as Record<string, unknown> | null;
      const dom = (dg?.domicilioFiscal ?? null) as Record<string, unknown> | null;
      const mono = (persona.datosMonotributo ?? null) as Record<string, unknown> | null;
      const catMono = (mono?.categoriaMonotributo ?? null) as Record<string, unknown> | null;
      const rg = (persona.datosRegimenGeneral ?? null) as Record<string, unknown> | null;

      const toArray = (v: unknown): Array<Record<string, unknown>> => {
        if (!v) return [];
        return Array.isArray(v) ? (v as Array<Record<string, unknown>>) : [v as Record<string, unknown>];
      };

      const rawImpuestos = [...toArray(mono?.impuesto), ...toArray(rg?.impuesto)];
      const rawActividades = [...toArray(mono?.actividadMonotributista), ...toArray(rg?.actividad)];

      const impuestosMap = new Map<string, { id: string | number; descripcion: string; periodo?: string | number | null }>();
      for (const imp of rawImpuestos) {
        const id = (imp.idImpuesto ?? imp.id ?? '') as string | number;
        const descripcion = String(imp.descripcionImpuesto ?? imp.descripcion ?? '');
        if (!id && !descripcion) continue;
        impuestosMap.set(String(id || descripcion), {
          id,
          descripcion,
          periodo: (imp.periodo ?? null) as string | number | null,
        });
      }

      const actividadesMap = new Map<string, { id: string | number; descripcion: string; periodo?: string | number | null }>();
      for (const act of rawActividades) {
        const id = (act.idActividad ?? act.id ?? '') as string | number;
        const descripcion = String(act.descripcionActividad ?? act.descripcion ?? '');
        if (!id && !descripcion) continue;
        actividadesMap.set(String(id || descripcion), {
          id,
          descripcion,
          periodo: (act.periodo ?? null) as string | number | null,
        });
      }

      const errorConstancia = (persona.errorConstancia ?? null) as { error?: unknown } | null;
      const errorMonotributo = (persona.errorMonotributo ?? null) as { error?: unknown } | null;
      const errorMensajes: string[] = [];
      for (const errObj of [errorConstancia, errorMonotributo]) {
        if (!errObj?.error) continue;
        if (Array.isArray(errObj.error)) {
          errorMensajes.push(...errObj.error.map((x) => String(x)));
        } else {
          errorMensajes.push(String(errObj.error));
        }
      }

      const nombre = typeof dg?.nombre === 'string' ? dg.nombre : null;
      const apellido = typeof dg?.apellido === 'string' ? dg.apellido : null;
      const razonSocial = typeof dg?.razonSocial === 'string' ? dg.razonSocial : null;
      const denominacion =
        razonSocial || [apellido, nombre].filter(Boolean).join(', ') || null;

      res.json({
        identificacion: cuit,
        encontrado: Boolean(dg),
        environment,
        denominacion,
        nombre,
        apellido,
        tipoPersona: typeof dg?.tipoPersona === 'string' ? dg.tipoPersona : null,
        tipoClave: typeof dg?.tipoClave === 'string' ? dg.tipoClave : null,
        estadoClave: typeof dg?.estadoClave === 'string' ? dg.estadoClave : null,
        mesCierre: typeof dg?.mesCierre === 'number' ? dg.mesCierre : null,
        domicilioFiscal: dom
          ? {
              direccion: typeof dom.direccion === 'string' ? dom.direccion : null,
              localidad: typeof dom.localidad === 'string' ? dom.localidad : null,
              provincia: typeof dom.descripcionProvincia === 'string' ? dom.descripcionProvincia : null,
              codPostal: typeof dom.codPostal === 'string' ? dom.codPostal : null,
              tipoDomicilio: typeof dom.tipoDomicilio === 'string' ? dom.tipoDomicilio : null,
            }
          : null,
        monotributo: catMono
          ? {
              categoria: typeof catMono.idCategoria === 'string' || typeof catMono.idCategoria === 'number' ? String(catMono.idCategoria) : null,
              descripcionCategoria: typeof catMono.descripcionCategoria === 'string' ? catMono.descripcionCategoria : null,
              periodo: (catMono.periodo ?? null) as string | number | null,
            }
          : null,
        impuestos: Array.from(impuestosMap.values()),
        actividades: Array.from(actividadesMap.values()),
        errorMensajes,
      });
    } catch (err) {
      console.error('Error in /api/arca/padron:', err);
      res.status(502).json({ error: 'Error al consultar el padrón fiscal de ARCA.' });
    }
  });

  const TRANSPARENCIA_PATHS: Record<string, string> = {
    personales: 'Prestamos/Personales',
    hipotecarios: 'Prestamos/Hipotecarios',
    prendarios: 'Prestamos/Prendarios',
    tarjetas: 'TarjetasCredito',
    paquetes: 'PaquetesProductos',
    plazosFijos: 'PlazosFijos',
    cajasAhorro: 'CajasAhorros',
  };

  app.get('/api/bcra/transparencia/:producto', async (req, res) => {
    const producto = String(req.params.producto ?? '');
    const pathSuffix = TRANSPARENCIA_PATHS[producto];
    if (!pathSuffix) {
      return res.status(400).json({ error: 'Categoría del Régimen de Transparencia no válida.' });
    }

    const q = normalize(typeof req.query.q === 'string' ? req.query.q : '');
    const entidadFilter = typeof req.query.entidad === 'string' ? req.query.entidad : '';
    const denominacionFilter = typeof req.query.denominacion === 'string' ? req.query.denominacion : '';
    const sort = typeof req.query.sort === 'string' ? req.query.sort : '';
    const dir = req.query.dir === 'desc' ? -1 : 1;
    const limit = Math.min(Math.max(Number(req.query.limit) || 120, 10), 400);

    try {
      const raw = await fetchJsonCached<{ results?: Array<Record<string, unknown>> }>(
        `bcra_transparencia_${producto}`,
        `https://api.bcra.gob.ar/transparencia/v1.0/${pathSuffix}`,
        60,
      );
      const list = Array.isArray(raw?.results) ? raw.results : [];

      const entidadesSet = new Set<string>();
      const denomsSet = new Set<string>();
      for (const item of list) {
        if (typeof item.descripcionEntidad === 'string' && item.descripcionEntidad.trim()) {
          entidadesSet.add(item.descripcionEntidad.trim());
        }
        if (typeof item.denominacion === 'string' && item.denominacion.trim()) {
          denomsSet.add(item.denominacion.trim());
        }
      }

      const filtered = list.filter((item) => {
        const ent = typeof item.descripcionEntidad === 'string' ? item.descripcionEntidad.trim() : '';
        const den = typeof item.denominacion === 'string' ? item.denominacion.trim() : '';
        if (entidadFilter && ent !== entidadFilter) return false;
        if (denominacionFilter && den !== denominacionFilter) return false;
        if (q) {
          const hay = normalize(
            [
              item.descripcionEntidad,
              item.nombreCompleto,
              item.nombreCorto,
              item.segmento,
              item.destinoFondos,
              item.beneficiario,
              item.beneficiarios,
              item.productosIntegrantes,
              item.canalConstitucion,
              item.denominacion,
            ]
              .filter(Boolean)
              .join(' '),
          );
          if (!hay.includes(q)) return false;
        }
        return true;
      });

      const num = (v: unknown, fallback: number) => (typeof v === 'number' && !Number.isNaN(v) ? v : fallback);

      const sorted = [...filtered].sort((a, b) => {
        if (sort === 'entidad') {
          return dir * String(a.descripcionEntidad ?? '').localeCompare(String(b.descripcionEntidad ?? ''), 'es');
        }
        if (sort === 'cft') {
          return dir * (num(a.costoFinancieroEfectivoTotalMaximo, dir > 0 ? Infinity : -Infinity) - num(b.costoFinancieroEfectivoTotalMaximo, dir > 0 ? Infinity : -Infinity));
        }
        if (sort === 'tea') {
          const field =
            producto === 'tarjetas'
              ? 'tasaEfectivaAnualMaximaFinanciacion'
              : producto === 'plazosFijos'
                ? 'tasaEfectivaAnualMinima'
                : 'tasaEfectivaAnualMaxima';
          return dir * (num(a[field], dir > 0 ? Infinity : -Infinity) - num(b[field], dir > 0 ? Infinity : -Infinity));
        }
        if (sort === 'montoMax') {
          return dir * (num(a.montoMaximoOtorgable, dir > 0 ? Infinity : -Infinity) - num(b.montoMaximoOtorgable, dir > 0 ? Infinity : -Infinity));
        }
        if (sort === 'mantenimiento') {
          const field =
            producto === 'tarjetas'
              ? 'comisionMaximaAdministracionMantenimiento'
              : 'comisionMaximaMantenimiento';
          return dir * (num(a[field], dir > 0 ? Infinity : -Infinity) - num(b[field], dir > 0 ? Infinity : -Infinity));
        }
        if (sort === 'ingresoMin') {
          return dir * (num(a.ingresoMinimoMensual, dir > 0 ? Infinity : -Infinity) - num(b.ingresoMinimoMensual, dir > 0 ? Infinity : -Infinity));
        }
        return 0;
      });

      res.json({
        producto,
        updatedAt: new Date().toISOString(),
        total: list.length,
        filteredCount: filtered.length,
        entidades: Array.from(entidadesSet).sort((a, b) => a.localeCompare(b, 'es')),
        denominaciones: Array.from(denomsSet).sort((a, b) => a.localeCompare(b, 'es')),
        items: sorted.slice(0, limit),
      });
    } catch (err) {
      console.error(`Error in /api/bcra/transparencia/${producto}:`, err);
      res.status(502).json({ error: 'No se pudo consultar el Régimen de Transparencia del BCRA.' });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`ArgentinaDatos Explorer running at http://localhost:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Fatal server error:', err);
  process.exit(1);
});

const REGIONAL_DOLARAPI_SOURCES = [
  { code: 'AR', country: 'Argentina', currency: 'ARS', endpoint: 'https://dolarapi.com/v1/dolares' },
  { code: 'CL', country: 'Chile', currency: 'CLP', endpoint: 'https://cl.dolarapi.com/v1/cotizaciones' },
  { code: 'UY', country: 'Uruguay', currency: 'UYU', endpoint: 'https://uy.dolarapi.com/v1/cotizaciones' },
  { code: 'BR', country: 'Brasil', currency: 'BRL', endpoint: 'https://br.dolarapi.com/v1/cotacoes' },
  { code: 'CO', country: 'Colombia', currency: 'COP', endpoint: 'https://co.dolarapi.com/v1/cotizaciones' },
  { code: 'MX', country: 'México', currency: 'MXN', endpoint: 'https://mx.dolarapi.com/v1/cotizaciones' },
  { code: 'BO', country: 'Bolivia', currency: 'BOB', endpoint: 'https://bo.dolarapi.com/v1/dolares' },
  { code: 'VE', country: 'Venezuela', currency: 'VES', endpoint: 'https://ve.dolarapi.com/v1/dolares' },
];

async function getRegionalDolarApi() {
  const cached = cache.get('dolarapi_regional');
  if (cached && Date.now() - cached.fetchedAt < cached.ttlMs) {
    return cached.data as Array<{
      code: string;
      country: string;
      currency: string;
      endpoint: string;
      quotes: Array<{
        id: string;
        moneda: string;
        nombre: string;
        casa?: string;
        compra: number | null;
        venta: number | null;
        promedio?: number | null;
        ultimoCierre?: number | null;
        fechaActualizacion: string;
      }>;
      error?: boolean;
    }>;
  }

  const results = await Promise.all(
    REGIONAL_DOLARAPI_SOURCES.map(async (src) => {
      try {
        const raw = await fetchJsonCached<Array<Record<string, unknown>>>(
          `dolarapi_${src.code}`,
          src.endpoint,
          10,
        );
        const quotes = (Array.isArray(raw) ? raw : []).map((q, idx) => ({
          id: `${src.code}-${String(q.casa ?? q.fuente ?? q.moneda ?? q.moeda ?? idx)}-${idx}`,
          moneda: String(q.moneda ?? q.moeda ?? 'USD'),
          nombre: String(q.nombre ?? q.nome ?? q.moneda ?? q.moeda ?? 'Dólar'),
          casa: typeof q.casa === 'string' ? q.casa : typeof q.fuente === 'string' ? q.fuente : undefined,
          compra: typeof q.compra === 'number' ? q.compra : null,
          venta: typeof q.venta === 'number' ? q.venta : typeof q.venda === 'number' ? q.venda : null,
          promedio: typeof q.promedio === 'number' ? q.promedio : null,
          ultimoCierre:
            typeof q.ultimoCierre === 'number'
              ? q.ultimoCierre
              : typeof q.fechoAnterior === 'number'
                ? q.fechoAnterior
                : null,
          fechaActualizacion: String(q.fechaActualizacion ?? q.dataAtualizacao ?? ''),
        }));
        return { ...src, quotes };
      } catch {
        return { ...src, quotes: [], error: true };
      }
    }),
  );

  cache.set('dolarapi_regional', {
    data: results,
    fetchedAt: Date.now(),
    ttlMs: 10 * 60 * 1000,
  });
  return results;
}

const APIDOCS_FALLBACK = [
  { name: 'Deudores BCRA', description: 'Central de Deudores', subdomain: 'deudores.bcra', tags: ['BCRA'], mode: 'multi-page' as const },
  { name: 'Cheques BCRA', description: 'Cheques denunciados', subdomain: 'cheques.bcra', tags: ['BCRA'], mode: 'multi-page' as const },
  { name: 'Principales Variables BCRA', description: 'Estadísticas Monetarias / Principales Variables', subdomain: 'principales-variables.bcra', tags: ['BCRA'], mode: 'multi-page' as const },
  { name: 'Estadisticas Cambiarias', description: 'Estadísticas Cambiarias', subdomain: 'estadisticas-cambiarias.bcra', tags: ['BCRA'], mode: 'multi-page' as const },
  { name: 'Indicadores Cambiarios BCRA', description: 'Balance Cambiario, Mercado de Cambios y sectores', subdomain: 'indicadores-cambiarios.bcra', tags: ['BCRA'], mode: 'multi-page' as const },
  { name: 'Regimen de Transparencia BCRA', description: 'Régimen de Transparencia', subdomain: 'regimen-transparencia.bcra', tags: ['BCRA'], mode: 'multi-page' as const },
  { name: 'SOFSE Trenes', description: 'API de Trenes de SOFSE', subdomain: 'trenes.sofse', tags: ['Transporte'], mode: 'multi-page' as const },
  { name: 'Georef', description: 'API del Servicio de Normalización de Datos Geográficos de Argentina', subdomain: 'georef.argentina', tags: ['Argentina'], mode: 'multi-page' as const },
  { name: 'Series de Tiempo', description: 'API de Series de Tiempo de la República Argentina', subdomain: 'series-tiempo.argentina', tags: ['Argentina'], mode: 'multi-page' as const },
  { name: 'Resultados Electorales', description: 'API de Resultados Electorales de la República Argentina', subdomain: 'resultados-electorales.argentina', tags: ['Argentina'], mode: 'multi-page' as const },
  { name: 'Presupuesto Abierto', description: 'API de Presupuesto Abierto de la República Argentina', subdomain: 'presupuesto-abierto.argentina', tags: ['Argentina'], mode: 'multi-page' as const },
  { name: 'Servicio Meteorológico Nacional', description: 'Tiempo actual y pronóstico oficial del SMN en todo el país', subdomain: 'smn.argentina', tags: ['Argentina'], mode: 'multi-page' as const },
  { name: 'CAMMESA', description: 'Demanda, generación y red del SADI', subdomain: 'cammesa', tags: ['Argentina', 'Energía'], mode: 'multi-page' as const },
  { name: 'USIG Buenos Aires', description: 'Normalizador de direcciones y Datos Útiles de CABA/AMBA (GCBA)', subdomain: 'usig.buenosaires', tags: ['Buenos Aires'], mode: 'multi-page' as const },
  { name: 'Buenos Aires Data', description: 'API CKAN v3 del Portal de Datos Abiertos de la Ciudad de Buenos Aires', subdomain: 'data.buenosaires', tags: ['Buenos Aires'], mode: 'multi-page' as const },
  { name: 'IDE Mendoza', description: 'Servicios geográficos ArcGIS REST de la Provincia de Mendoza', subdomain: 'ide-mendoza', tags: ['Mendoza'], mode: 'multi-page' as const },
  { name: 'IDE Río Negro', description: 'Servicios geográficos y catastrales ArcGIS REST de la Provincia de Río Negro', subdomain: 'ide-rionegro', tags: ['Río Negro'], mode: 'multi-page' as const },
  { name: 'Catastro Neuquén', description: 'Servicios geográficos y catastrales ArcGIS REST de la Provincia del Neuquén', subdomain: 'catastro-neuquen', tags: ['Neuquén'], mode: 'multi-page' as const },
  { name: 'Data912', description: 'API de datos financieros y precios en vivo (educativo)', subdomain: 'data912', tags: ['Finanzas'], mode: 'multi-page' as const },
  { name: 'IOL', description: 'API de brokerage de IOL Inversiones', subdomain: 'iol', tags: ['Finanzas'], mode: 'external' as const, externalUrl: 'https://api.iolinversiones.com/' },
];

async function getApiDocsCatalog() {
  return APIDOCS_FALLBACK.map((s) => {
    const isExt = s.mode === 'external' && 'externalUrl' in s && s.externalUrl;
    const base = isExt ? s.externalUrl!.replace(/\/$/, '') : `https://${s.subdomain}.apidocs.ar`;
    return {
      name: s.name,
      description: s.description,
      subdomain: s.subdomain,
      tags: s.tags,
      mode: s.mode,
      url: `${base}/`,
      openapiUrl: `${base}/openapi.json`,
      llmsUrl: `${base}/llms.txt`,
    };
  });
}

const ECOSYSTEM_REPOS_META = [
  {
    slug: 'argentinadatos.com',
    name: 'argentinadatos.com',
    fallbackDescription: 'API pública para diferentes datos de Argentina (finanzas, dólares, inflación, Congreso y feriados).',
    homepage: 'https://argentinadatos.com',
    roleLabel: 'API principal',
    kind: 'api' as const,
    integrationNote: 'Integrada en vivo en Resumen, Dólares históricos, Inflación e Índices, Tasas y FCI, Congreso y Feriados.',
    targetSection: 'api',
    targetSubTab: 'argentinadatos',
  },
  {
    slug: 'dashboard.argentinadatos.com',
    name: 'dashboard.argentinadatos.com',
    fallbackDescription: 'Panel de visualizaciones interactivas para la API de ArgentinaDatos.',
    homepage: 'https://dashboard.argentinadatos.com',
    roleLabel: 'Panel de datos',
    kind: 'dashboard' as const,
    integrationNote: 'Base de navegación y visualizaciones de esta aplicación.',
    targetSection: 'overview',
  },
  {
    slug: 'dolarapi.com',
    name: 'dolarapi.com',
    fallbackDescription: 'API en EsJS para cotizaciones de Dólar y monedas en Argentina, Chile, Uruguay, Brasil, Colombia, México, Bolivia y Venezuela.',
    homepage: 'https://dolarapi.com',
    roleLabel: 'API regional FX',
    kind: 'api' as const,
    integrationNote: 'Integrada en vivo en Dólares y Monedas (Argentina + Latinoamérica) y en el buscador global.',
    targetSection: 'cotizaciones',
    targetSubTab: 'regional',
  },
  {
    slug: 'apidocs.ar',
    name: 'apidocs.ar',
    fallbackDescription: 'Catálogo abierto de documentaciones de APIs de Argentina a partir de especificaciones OpenAPI.',
    homepage: 'https://apidocs.ar',
    roleLabel: 'Catálogo OpenAPI',
    kind: 'catalog' as const,
    integrationNote: 'Integrado en la sección APIs con las 20 especificaciones públicas (BCRA, Georef, SMN, CAMMESA, GCBA y más).',
    targetSection: 'api',
    targetSubTab: 'apidocs',
  },
  {
    slug: 'zinga',
    name: 'zinga',
    fallbackDescription: 'App de música para dispositivos UPnP desarrollada con Nuxt 4 y Tauri 2 (soporte TIDAL, ffmpeg y GStreamer).',
    homepage: 'https://zinga.enzonotario.me',
    roleLabel: 'App de escritorio',
    kind: 'desktop' as const,
    integrationNote: 'Proyecto de escritorio independiente orientado a audio UPnP/TIDAL local (no ejecutable en navegador). Incluido en este directorio con enlace oficial.',
    targetSection: 'ecosistema',
  },
];

async function getEcosystemRepos() {
  const cached = cache.get('ecosystem_repos');
  if (cached && Date.now() - cached.fetchedAt < cached.ttlMs) {
    return cached.data as Array<{
      slug: string;
      name: string;
      description: string;
      url: string;
      homepage: string | null;
      language: string | null;
      stars: number;
      topics: string[];
      updatedAt: string | null;
      roleLabel: string;
      kind: 'api' | 'dashboard' | 'catalog' | 'desktop';
      integrationNote: string;
      targetSection?: string;
      targetSubTab?: string;
    }>;
  }

  const repos = await Promise.all(
    ECOSYSTEM_REPOS_META.map(async (meta) => {
      try {
        const gh = await fetchJsonCached<Record<string, unknown>>(
          `gh_${meta.slug}`,
          `https://api.github.com/repos/enzonotario/${meta.slug}`,
          60,
        );
        return {
          slug: meta.slug,
          name: meta.name,
          description: typeof gh.description === 'string' && gh.description ? gh.description : meta.fallbackDescription,
          url: `https://github.com/enzonotario/${meta.slug}`,
          homepage: typeof gh.homepage === 'string' && gh.homepage ? gh.homepage : meta.homepage,
          language: typeof gh.language === 'string' ? gh.language : null,
          stars: typeof gh.stargazers_count === 'number' ? gh.stargazers_count : 0,
          topics: Array.isArray(gh.topics) ? (gh.topics as string[]) : [],
          updatedAt: typeof gh.pushed_at === 'string' ? gh.pushed_at : null,
          roleLabel: meta.roleLabel,
          kind: meta.kind,
          integrationNote: meta.integrationNote,
          targetSection: meta.targetSection,
          targetSubTab: meta.targetSubTab,
        };
      } catch {
        return {
          slug: meta.slug,
          name: meta.name,
          description: meta.fallbackDescription,
          url: `https://github.com/enzonotario/${meta.slug}`,
          homepage: meta.homepage,
          language: null,
          stars: 0,
          topics: [],
          updatedAt: null,
          roleLabel: meta.roleLabel,
          kind: meta.kind,
          integrationNote: meta.integrationNote,
          targetSection: meta.targetSection,
          targetSubTab: meta.targetSubTab,
        };
      }
    }),
  );

  cache.set('ecosystem_repos', {
    data: repos,
    fetchedAt: Date.now(),
    ttlMs: 60 * 60 * 1000,
  });
  return repos;
}

