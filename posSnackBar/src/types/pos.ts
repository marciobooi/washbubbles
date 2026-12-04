export type ScreenId =
  | 'login'
  | 'mesas'
  | 'pedido'
  | 'balcao'
  | 'kds'
  | 'encomendas'
  | 'nova-encomenda'
  | 'stocks'
  | 'producao'
  | 'quebras'
  | 'fornecedores'
  | 'analytics'
  | 'clientes'
  | 'zreport'
  | 'fiscal'
  | 'definicoes';

export type TableArea = string;
export type TableStatus = 'Livre' | 'Ocupada' | 'Conta Pedida';

export type IvaRate = number;

export interface IvaTaxRate {
  id: string;
  name: string;
  rate: number;
  code: string;
}

export type ProductCategory = string;

export type PaymentMethod = 'Numerário' | 'Multibanco' | 'MB WAY' | 'Conta-Corrente';

export interface StaffMember {
  id: string;
  name: string;
  initials: string;
  role: string;
  avatarBg: string;
  pin: string;
  defaultScreen: ScreenId;
  allowedScreens: ScreenId[];
  active: boolean;
}

export interface RolePreset {
  id: string;
  label: string;
  defaultScreen: ScreenId;
  allowedScreens: ScreenId[];
}

export interface Product {
  id: string;
  name: string;
  subtitle: string;
  category: ProductCategory;
  price: number;
  ivaRate: IvaRate;
  unit: 'un' | 'kg' | 'dose' | 'menu';
  image: string;
  icon: string;
  sendToKitchen: boolean;
  isCakeOrderable?: boolean;
  allergens?: string[];
  popular?: boolean;
}

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  unitPrice: number;
  qty: number;
  unit: 'un' | 'kg' | 'dose' | 'menu';
  ivaRate: IvaRate;
  image?: string;
  note?: string;
  sentToKitchen?: boolean;
}

export interface DiningTable {
  id: string;
  code: string;
  area: TableArea;
  seats: number;
  status: TableStatus;
  occupiedSince?: string;
  guests?: number;
  waiter?: string;
  cart: CartItem[];
}

export interface OvenBatch {
  id: string;
  name: string;
  trayCount: string;
  remainingMinutes: number;
  totalMinutes: number;
  status: 'No Forno' | 'Quase Pronto' | 'Pronto';
  badgeColor: string;
}

export interface KdsTicketItem {
  id: string;
  name: string;
  qty: number;
  note?: string;
  done: boolean;
}

export interface KdsTicket {
  id: string;
  code: string;
  channel: 'Mesa' | 'Take-Away' | 'Encomenda';
  areaLabel: string;
  elapsedMinutes: number;
  dueTime?: string;
  status: 'Atraso' | 'Em Preparação' | 'Pronto' | 'Entregue';
  items: KdsTicketItem[];
}

export type CakeOrderStatus = 'Confirmada' | 'Em Produção' | 'Pronta' | 'Entregue';

export interface CakeOrderItem {
  id: string;
  name: string;
  qtyLabel: string;
  unitPrice: number;
  quantity: number;
}

export interface CakeOrder {
  id: string;
  code: string;
  clientName: string;
  clientPhone: string;
  clientNif?: string;
  pickupDate: string;
  pickupTime: string;
  pickupLocation: string;
  status: CakeOrderStatus;
  dedication: string;
  allergens: string[];
  items: CakeOrderItem[];
  total: number;
  depositPaid: number;
  paymentMethodDeposit: PaymentMethod;
  balancePaid: boolean;
  notes?: string;
}

export type StockCategory =
  | 'Bebidas & Pressão'
  | 'Padaria'
  | 'Cafetaria'
  | 'Consumíveis';

export interface StockItem {
  id: string;
  sku: string;
  name: string;
  category: StockCategory;
  unit: 'un' | 'kg' | 'L' | 'rolo' | 'emb';
  currentQty: number;
  minQty: number;
  unitCost: number;
  supplier: string;
  lastUpdated: string;
  image?: string;
  icon: string;
  ivaRate?: IvaRate;
  salePrice?: number;
  linkedProductId?: string;
}

export interface StockMovement {
  id: string;
  itemId: string;
  itemName: string;
  type: 'Entrada' | 'Quebra' | 'Ajuste' | 'Produção';
  qtyDelta: number;
  reason: string;
  costImpact: number;
  operator: string;
  timestamp: string;
}

export interface RecipeIngredient {
  stockId: string;
  name: string;
  qtyPerBatch: number;
  unit: string;
  unitCost: number;
}

export interface ProductionRecipe {
  id: string;
  name: string;
  category: string;
  yieldLabel: string;
  yieldCount: number;
  prepMinutes: number;
  ovenTemp: string;
  salePriceUnit: number;
  image: string;
  ingredients: RecipeIngredient[];
}

export interface WasteLog {
  id: string;
  timestamp: string;
  itemName: string;
  stockId?: string;
  reason: 'Excedente Fim de Dia' | 'Queimado / Defeito Forno' | 'Prazo Validade' | 'Avaria / Queda';
  qty: number;
  unit: string;
  costLoss: number;
  operator: string;
  note?: string;
  voided?: boolean;
}

export interface SupplierInvoice {
  id: string;
  invoiceNumber: string;
  supplierName: string;
  supplierNif: string;
  date: string;
  itemsSummary: string;
  total: number;
  ivaTotal: number;
  status: 'Pago' | 'Pendente' | 'Em Conferência';
}

export interface AllergenMatrixRow {
  id: string;
  productName: string;
  category: string;
  gluten: boolean;
  eggs: boolean;
  dairy: boolean;
  nuts: boolean;
  soy: boolean;
  sulfites: boolean;
  notes: string;
}

export interface ClientProfile {
  id: string;
  name: string;
  type: 'Empresa' | 'Particular';
  nif: string;
  phone: string;
  email: string;
  stamps: number;
  maxStamps: number;
  totalSpent: number;
  creditBalance: number;
  creditLimit: number;
  lastVisit: string;
}

export type FiscalDocType = 'FT' | 'FR' | 'FS' | 'NC' | 'CM';
export type ATStatus = 'Comunicado AT' | 'Pendente AT' | 'Anulado';

export interface FiscalDocument {
  id: string;
  number: string;
  atcud: string;
  type: FiscalDocType;
  typeLabel: string;
  dateTime: string;
  clientName: string;
  clientNif: string;
  paymentMethod: string;
  netTotal: number;
  ivaTotal: number;
  grossTotal: number;
  status: ATStatus;
  hash4: string;
}

export interface CashMovement {
  id: string;
  type: 'Sangria' | 'Reforço';
  amount: number;
  reason: string;
  operator: string;
  timestamp: string;
}

export interface ZReportRecord {
  id: string;
  openedAt: string;
  closedAt: string;
  operator: string;
  openingFloat: number;
  cashSales: number;
  cardSales: number;
  mbWaySales: number;
  creditSales: number;
  movementsNet: number;
  expectedCash: number;
  countedCash: number;
  diff: number;
  varianceNote?: string;
  totalSales: number;
}

export interface StoreTheme {
  primaryColor: string;
  canvasColor: string;
  canvasImageUrl?: string;
  railStyle: 'brand' | 'dark' | 'light';
  cornerStyle: 'rounded' | 'medium' | 'sharp';
}

export interface StoreSettings {
  name: string;
  tagline: string;
  nif: string;
  address: string;
  phone: string;
  atSeries: string;
  printerBalcao: string;
  printerCozinha: string;
  autoPrintReceipt: boolean;
  autoSendAtWebservice: boolean;
  ivaReduced: number;
  ivaIntermediate: number;
  ivaNormal: number;
  ivaRates: IvaTaxRate[];
  categories: string[];
  tableAreas: string[];
  brandIcon: string;
  logoDataUrl?: string;
  theme: StoreTheme;
}

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  type: 'success' | 'info' | 'warning' | 'error';
}
