export type NavSection =
  | 'overview'
  | 'cotizaciones'
  | 'economia'
  | 'finanzas'
  | 'congreso'
  | 'calendario'
  | 'personas'
  | 'transparencia'
  | 'api'
  | 'ecosistema';

export type CotizacionesTab = 'argentina' | 'regional';
export type ApiTab = 'apidocs' | 'argentinadatos';
export type FinanzasTab = 'plazoFijo' | 'rendimientos' | 'fci' | 'depositos';
export type CongresoTab = 'diputados' | 'senadores' | 'bloques';
export type FciCategoria = 'mercadoDinero' | 'rentaFija' | 'rentaVariable' | 'rentaMixta';

export type TimeRange = '1m' | '3m' | '6m' | '1y' | '2y' | '5y' | '10y' | 'all';

export interface DolarQuote {
  casa: string;
  nombre: string;
  compra: number | null;
  venta: number | null;
  fecha: string;
  brechaOficial: number | null;
  spread: number | null;
}

export interface MonedaQuote {
  moneda: string;
  nombre: string;
  compra: number | null;
  venta: number | null;
  fecha: string;
}

export interface DolarHistoryPoint {
  fecha: string;
  oficial: number | null;
  blue: number | null;
  bolsa: number | null;
  contadoconliqui: number | null;
  mayorista: number | null;
  cripto: number | null;
  tarjeta: number | null;
}

export interface IndexPoint {
  fecha: string;
  valor: number;
}

export interface PlazoFijoTasa {
  montoMinimo: number | null;
  montoMaximo: number | null;
  plazoMinDias: number;
  plazoMaxDias: number;
  tna: number;
}

export interface PlazoFijoBanco {
  entidad: string;
  logo: string | null;
  tnaClientes: number;
  tnaNoClientes: number;
  enlace: string | null;
  tasas: PlazoFijoTasa[];
}

export interface RendimientoItem {
  moneda: string;
  apy: number;
  fecha: string;
  bonusValue?: number;
  bonusThreshold?: number | null;
}

export interface RendimientoEntidad {
  entidad: string;
  retiroUsdBancario: boolean;
  rendimientos: RendimientoItem[];
}

export interface FciFondo {
  fondo: string;
  horizonte: string | null;
  fecha: string;
  vcp: number | null;
  ccp: number | null;
  patrimonio: number | null;
}

export interface DiputadoRecord {
  id: string;
  nombre: string;
  apellido: string;
  nombreCompleto: string;
  provincia: string;
  bloque: string;
  banca: number | null;
  foto: string | null;
  genero: string;
  juramentoFecha: string;
  ceseFecha: string | null;
  periodoInicio: string | null;
  periodoFin: string | null;
  vigente: boolean;
}

export interface SenadorRecord {
  id: string;
  nombre: string;
  provincia: string;
  bloque: string;
  partido: string;
  email: string | null;
  telefono: string | null;
  foto: string | null;
  observaciones: string | null;
  periodoInicio: string | null;
  periodoFin: string | null;
  periodoRealFin: string | null;
  redes: Record<string, string> | Array<{ tipo?: string; url?: string }> | null;
  vigente: boolean;
}

export interface SenadoBloque {
  id: string;
  nombre: string;
  presidente: string | null;
  integrantes: number;
  senadores: Array<{ id: string; nombre: string }>;
  agentes: number;
  brutoMensualEstimado: number;
  brutoMensualConAdicionalFuncion: number;
}

export interface FeriadoRecord {
  fecha: string;
  tipo: string;
  nombre: string;
}

export interface EventoPresidencial {
  fecha: string;
  tipo: string;
  evento: string;
}

export interface OverviewResponse {
  updatedAt: string;
  dolares: DolarQuote[];
  monedas: MonedaQuote[];
  dolaresHistory: DolarHistoryPoint[];
  inflacionMensualUltimo: IndexPoint | null;
  inflacionMensualAnterior: IndexPoint | null;
  inflacionInteranualUltimo: IndexPoint | null;
  inflacionReciente: IndexPoint[];
  riesgoPaisUltimo: IndexPoint | null;
  riesgoPaisAnterior: IndexPoint | null;
  riesgoPaisReciente: IndexPoint[];
  uvaUltimo: IndexPoint | null;
  cerUltimo: IndexPoint | null;
  depositos30DiasUltimo: IndexPoint | null;
  proximosFeriados: FeriadoRecord[];
  congresoResumen: {
    senadoresVigentes: number;
    senadoresHistoricos: number;
    diputadosVigentes: number;
    diputadosHistoricos: number;
    bloquesSenado: number;
  };
  mejorPlazoFijo: {
    entidad: string;
    tnaClientes: number;
  } | null;
}

export interface DolaresLatestResponse {
  updatedAt: string;
  dolares: DolarQuote[];
  monedas: MonedaQuote[];
}

export interface EconomiaResponse {
  updatedAt: string;
  latest: {
    inflacionMensual: IndexPoint | null;
    inflacionInteranual: IndexPoint | null;
    riesgoPais: IndexPoint | null;
    uva: IndexPoint | null;
    cer: IndexPoint | null;
  };
  inflacion: IndexPoint[];
  inflacionInteranual: IndexPoint[];
  riesgoPais: IndexPoint[];
  uva: IndexPoint[];
  cer: IndexPoint[];
}

export interface CongresoListResponse<T> {
  updatedAt: string;
  total: number;
  vigentesCount: number;
  filteredCount: number;
  provincias: string[];
  bloques: string[];
  bloqueBreakdown: Array<{ bloque: string; count: number }>;
  items: T[];
}

export interface SearchResultItem {
  id: string;
  category:
    | 'dolares'
    | 'monedas'
    | 'regional'
    | 'diputados'
    | 'senadores'
    | 'bloques'
    | 'plazoFijo'
    | 'rendimientos'
    | 'fci'
    | 'feriados'
    | 'eventos'
    | 'apidocs'
    | 'repos'
    | 'personas';
  title: string;
  subtitle: string;
  valueText?: string;
  section: NavSection;
  subTab?: string;
  queryHint?: string;
  recordId?: string;
}

export interface SearchResponse {
  query: string;
  total: number;
  results: SearchResultItem[];
  groupedCounts: Record<string, number>;
}

export interface DolarApiQuote {
  id: string;
  moneda: string;
  nombre: string;
  casa?: string;
  compra: number | null;
  venta: number | null;
  promedio?: number | null;
  ultimoCierre?: number | null;
  fechaActualizacion: string;
}

export interface DolarApiCountry {
  code: string;
  country: string;
  currency: string;
  endpoint: string;
  quotes: DolarApiQuote[];
  error?: boolean;
}

export interface ApiDocSite {
  name: string;
  description: string;
  subdomain: string;
  tags: string[];
  mode: 'multi-page' | 'external';
  url: string;
  openapiUrl: string;
  llmsUrl: string;
}

export interface EcosystemRepo {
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
  targetSection?: NavSection;
  targetSubTab?: string;
}

export interface BcraEntidadActual {
  entidad: string;
  situacion: number;
  fechaSit1: string | null;
  montoMiles: number;
  diasAtrasoPago: number;
  refinanciaciones: boolean;
  recategorizacionOblig: boolean;
  situacionJuridica: boolean;
  irrecDisposicionTecnica: boolean;
  enRevision: boolean;
  procesoJud: boolean;
}

export interface BcraPeriodoHistorico {
  periodo: string;
  totalMiles: number;
  entidades: Array<{
    entidad: string;
    situacion: number;
    montoMiles: number;
    enRevision: boolean;
    procesoJud: boolean;
  }>;
}

export interface BcraChequeRechazado {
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
}

export interface BcraDeudoresResponse {
  identificacion: string;
  denominacion: string | null;
  encontrado: boolean;
  actual: {
    periodo: string;
    entidades: BcraEntidadActual[];
    totalMiles: number;
    peorSituacion: number;
  } | null;
  historicas: BcraPeriodoHistorico[];
  chequesRechazados: BcraChequeRechazado[];
}

export interface ArcaStatusResponse {
  configured: boolean;
  environment: 'dev' | 'prod';
}

export interface ArcaPadronItem {
  id: string | number;
  descripcion: string;
  periodo?: string | number | null;
}

export interface ArcaPadronResponse {
  identificacion: string;
  encontrado: boolean;
  environment: 'dev' | 'prod';
  denominacion: string | null;
  nombre: string | null;
  apellido: string | null;
  tipoPersona: string | null;
  tipoClave: string | null;
  estadoClave: string | null;
  mesCierre: number | null;
  domicilioFiscal: {
    direccion: string | null;
    localidad: string | null;
    provincia: string | null;
    codPostal: string | null;
    tipoDomicilio: string | null;
  } | null;
  monotributo: {
    categoria: string | null;
    descripcionCategoria: string | null;
    periodo: string | number | null;
  } | null;
  impuestos: ArcaPadronItem[];
  actividades: ArcaPadronItem[];
  errorMensajes: string[];
}

export type TransparenciaProducto =
  | 'personales'
  | 'hipotecarios'
  | 'prendarios'
  | 'tarjetas'
  | 'paquetes'
  | 'plazosFijos'
  | 'cajasAhorro';

export interface TransparenciaResponse {
  producto: TransparenciaProducto;
  updatedAt: string;
  total: number;
  filteredCount: number;
  entidades: string[];
  denominaciones: string[];
  items: Array<Record<string, unknown>>;
}
