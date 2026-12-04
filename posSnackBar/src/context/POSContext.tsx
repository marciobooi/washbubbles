import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  ALL_POS_SCREENS,
  DEFAULT_STORE_THEME,
  INITIAL_ALLERGEN_MATRIX,
  INITIAL_CAKE_ORDERS,
  INITIAL_CATEGORIES,
  INITIAL_CLIENTS,
  INITIAL_FISCAL_DOCS,
  INITIAL_IVA_RATES,
  INITIAL_KDS_TICKETS,
  INITIAL_OVEN_BATCHES,
  INITIAL_PRODUCTS,
  INITIAL_RECIPES,
  INITIAL_STAFF,
  INITIAL_STOCKS,
  INITIAL_STORE_SETTINGS,
  INITIAL_SUPPLIER_INVOICES,
  INITIAL_TABLE_AREAS,
  INITIAL_TABLES,
  INITIAL_WASTE_LOGS,
  STAFF_ROLE_PRESETS,
} from '../data/posData';
import {
  AllergenMatrixRow,
  CakeOrder,
  CakeOrderStatus,
  CartItem,
  CashMovement,
  ClientProfile,
  DiningTable,
  FiscalDocument,
  IvaTaxRate,
  KdsTicket,
  OvenBatch,
  PaymentMethod,
  Product,
  ProductionRecipe,
  ScreenId,
  StaffMember,
  StockItem,
  StockMovement,
  StoreSettings,
  StoreTheme,
  SupplierInvoice,
  TableArea,
  ToastMessage,
  WasteLog,
  ZReportRecord,
} from '../types/pos';

const SETTINGS_STORAGE_KEY = 'docetejo_store_settings_v1';
const STAFF_STORAGE_KEY = 'docetejo_staff_v1';
const PRODUCTS_STORAGE_KEY = 'docetejo_products_v1';
const TABLES_STORAGE_KEY = 'docetejo_tables_v1';
const STOCKS_STORAGE_KEY = 'docetejo_stocks_v1';

function resolveMemberAllowedScreens(member: Partial<StaffMember>): ScreenId[] {
  if (Array.isArray(member.allowedScreens) && member.allowedScreens.length > 0) {
    return member.allowedScreens;
  }
  const initialMatch = INITIAL_STAFF.find((s) => s.id === member.id);
  if (initialMatch) return initialMatch.allowedScreens;
  const presetMatch = STAFF_ROLE_PRESETS.find((r) => r.label === member.role);
  if (presetMatch) return presetMatch.allowedScreens;
  return ALL_POS_SCREENS;
}

function memberCanAccessScreen(member: StaffMember, screen: ScreenId): boolean {
  if (screen === 'login') return true;
  const allowed = resolveMemberAllowedScreens(member);
  if (screen === 'nova-encomenda') {
    return allowed.includes('nova-encomenda') || allowed.includes('encomendas');
  }
  return allowed.includes(screen);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (Number.isNaN(num)) return [0, 166, 180];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHex(r: number, g: number, b: number): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    '#' +
    [clamp(r), clamp(g), clamp(b)]
      .map((v) => v.toString(16).padStart(2, '0'))
      .join('')
  );
}

function mixHex(hexA: string, hexB: string, weightB: number): string {
  const [r1, g1, b1] = hexToRgb(hexA);
  const [r2, g2, b2] = hexToRgb(hexB);
  const w = Math.max(0, Math.min(1, weightB));
  return rgbToHex(r1 + (r2 - r1) * w, g1 + (g2 - g1) * w, b1 + (b2 - b1) * w);
}

function applyThemeToDocument(theme: StoreTheme) {
  const root = document.documentElement.style;
  const p = theme.primaryColor || DEFAULT_STORE_THEME.primaryColor;
  root.setProperty('--color-brand-50', mixHex(p, '#ffffff', 0.91));
  root.setProperty('--color-brand-100', mixHex(p, '#ffffff', 0.8));
  root.setProperty('--color-brand-200', mixHex(p, '#ffffff', 0.62));
  root.setProperty('--color-brand-400', mixHex(p, '#ffffff', 0.25));
  root.setProperty('--color-brand-500', mixHex(p, '#ffffff', 0.1));
  root.setProperty('--color-brand-600', p);
  root.setProperty('--color-brand-700', mixHex(p, '#000000', 0.18));
  root.setProperty('--color-brand-800', mixHex(p, '#000000', 0.34));
  root.setProperty('--color-brand-900', mixHex(p, '#000000', 0.48));
  root.setProperty('--color-app-canvas', theme.canvasColor || DEFAULT_STORE_THEME.canvasColor);
  root.setProperty(
    '--app-canvas-image',
    theme.canvasImageUrl
      ? `linear-gradient(rgba(15, 23, 42, 0.2), rgba(15, 23, 42, 0.2)), url("${theme.canvasImageUrl.replace(/"/g, '\\"')}")`
      : 'none'
  );

  const radiusMap = {
    rounded: { pos: '20px', lg: '24px' },
    medium: { pos: '12px', lg: '16px' },
    sharp: { pos: '6px', lg: '8px' },
  }[theme.cornerStyle || 'rounded'];
  root.setProperty('--radius-pos', radiusMap.pos);
  root.setProperty('--radius-pos-lg', radiusMap.lg);
}

export function round2(val: number): number {
  return Math.round((val + Number.EPSILON) * 100) / 100;
}

export function formatEUR(val: number): string {
  const fixed = val.toFixed(2).replace('.', ',');
  return `${fixed} €`;
}

export function formatKg(val: number): string {
  return `${val.toFixed(3).replace('.', ',')} kg`;
}

export function getTableTotal(table: DiningTable): number {
  return round2(table.cart.reduce((acc, item) => acc + item.unitPrice * item.qty, 0));
}

export interface POSContextValue {
  activeScreen: ScreenId;
  setActiveScreen: (screen: ScreenId) => void;
  allowedScreens: ScreenId[];
  hasScreenAccess: (screen: ScreenId) => boolean;
  staff: StaffMember[];
  currentOperator: StaffMember;
  loginWithPin: (pin: string, targetScreen?: ScreenId) => boolean;
  logoutToPin: () => void;

  tables: DiningTable[];
  activeTableId: string;
  setActiveTableId: (tableId: string) => void;
  openTable: (tableId: string) => void;
  addToTableCart: (tableId: string, product: Product, qty?: number) => void;
  updateTableItemQty: (tableId: string, itemId: string, delta: number) => void;
  removeTableItem: (tableId: string, itemId: string) => void;
  sendTableToKitchen: (tableId: string) => void;
  requestTableBill: (tableId: string) => void;
  payTableOrder: (
    tableId: string,
    method: PaymentMethod,
    nif: string,
    emitInvoice: boolean
  ) => FiscalDocument;

  products: Product[];
  addCatalogProduct: (product: Omit<Product, 'id'>) => void;
  updateCatalogProduct: (id: string, patch: Partial<Omit<Product, 'id'>>) => void;
  removeCatalogProduct: (id: string) => void;
  addTable: (code: string, area: TableArea, seats: number) => void;
  updateTable: (id: string, patch: Partial<Omit<DiningTable, 'id' | 'cart'>>) => void;
  removeTable: (id: string) => boolean;
  addIvaRate: (tax: Omit<IvaTaxRate, 'id'>) => boolean;
  updateIvaRate: (id: string, patch: Partial<Omit<IvaTaxRate, 'id'>>) => boolean;
  removeIvaRate: (id: string) => boolean;
  addCategory: (name: string) => boolean;
  removeCategory: (name: string) => boolean;
  addTableArea: (name: string) => boolean;
  removeTableArea: (name: string) => boolean;
  addStaffMember: (member: Omit<StaffMember, 'id'>) => boolean;
  updateStaffMember: (id: string, patch: Partial<Omit<StaffMember, 'id'>>) => boolean;
  removeStaffMember: (id: string) => boolean;

  balcaoCart: CartItem[];
  balcaoWeightKg: number;
  setBalcaoWeightKg: (kg: number) => void;
  addToBalcaoCart: (product: Product) => void;
  updateBalcaoItemQty: (itemId: string, delta: number) => void;
  clearBalcaoCart: () => void;
  payBalcaoOrder: (
    method: PaymentMethod,
    nif: string,
    emitInvoice?: boolean
  ) => FiscalDocument | null;

  ovenBatches: OvenBatch[];
  advanceOvenBatch: (batchId: string) => void;
  addOvenBatch: (name: string, trayCount: string, totalMinutes: number) => void;
  kdsTickets: KdsTicket[];
  toggleKdsItem: (ticketId: string, itemId: string) => void;
  advanceKdsTicket: (ticketId: string) => void;

  cakeOrders: CakeOrder[];
  createCakeOrder: (order: Omit<CakeOrder, 'id' | 'code'>) => CakeOrder;
  updateCakeOrderStatus: (orderId: string, status: CakeOrderStatus) => void;
  collectCakeBalance: (orderId: string, method: PaymentMethod) => void;

  stocks: StockItem[];
  stockMovements: StockMovement[];
  adjustStock: (
    stockId: string,
    delta: number,
    type: StockMovement['type'],
    reason: string,
    costImpact?: number
  ) => void;
  addStockItem: (item: Omit<StockItem, 'id' | 'lastUpdated'>) => void;
  updateStockItem: (id: string, patch: Partial<StockItem>) => void;

  recipes: ProductionRecipe[];
  producedBatchesToday: number;
  recordProduction: (recipeId: string, batches: number) => void;

  wasteLogs: WasteLog[];
  recordWaste: (entry: Omit<WasteLog, 'id' | 'timestamp' | 'operator'>) => void;
  voidWaste: (wasteId: string) => void;

  supplierInvoices: SupplierInvoice[];
  recordSupplierPurchase: (invoice: Omit<SupplierInvoice, 'id'>) => void;
  allergenMatrix: AllergenMatrixRow[];

  clients: ClientProfile[];
  stampClientCard: (clientId: string) => void;
  settleClientCredit: (clientId: string, method: PaymentMethod) => void;
  addClient: (client: Omit<ClientProfile, 'id' | 'stamps' | 'maxStamps' | 'totalSpent' | 'lastVisit'>) => void;

  fiscalDocs: FiscalDocument[];
  emitCreditNote: (docId: string) => void;
  resendFiscalAT: (docId: string) => void;
  billGuiaRemessa: (docId: string) => void;

  shiftOpen: boolean;
  shiftOpenedAt: string;
  openingFloat: number;
  shiftCashSales: number;
  shiftCardSales: number;
  shiftMbWaySales: number;
  shiftCreditSales: number;
  cashMovements: CashMovement[];
  zReports: ZReportRecord[];
  openShift: (floatAmount: number) => void;
  recordCashMovement: (type: 'Sangria' | 'Reforço', amount: number, reason: string) => void;
  closeShiftZReport: (countedCash: number, varianceNote?: string) => void;

  storeSettings: StoreSettings;
  updateStoreSettings: (patch: Partial<StoreSettings>, silent?: boolean) => void;
  updateStoreTheme: (patch: Partial<StoreTheme>) => void;
  resetStoreTheme: () => void;

  toasts: ToastMessage[];
  showToast: (title: string, subtitle?: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;
}

const POSContext = createContext<POSContextValue | null>(null);

const initialBalcaoCart: CartItem[] = [
  {
    id: 'bc-1',
    productId: 'pr-caixa-nata',
    name: 'Caixa 6 Pastéis Nata',
    unitPrice: 7.8,
    qty: 1,
    unit: 'un',
    ivaRate: 13,
  },
  {
    id: 'bc-2',
    productId: 'pr-pao-mistura',
    name: 'Pão de Mistura (Peso)',
    unitPrice: 2.6,
    qty: 0.5,
    unit: 'kg',
    ivaRate: 6,
  },
];

export const POSProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [activeScreen, setActiveScreen] = useState<ScreenId>('mesas');
  const [staff, setStaff] = useState<StaffMember[]>(() => {
    try {
      const saved = window.localStorage.getItem(STAFF_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<StaffMember>[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.map((m, idx) => ({
            ...INITIAL_STAFF[0],
            ...m,
            id: m.id || `st-saved-${idx}`,
            allowedScreens: resolveMemberAllowedScreens(m),
          })) as StaffMember[];
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_STAFF;
  });
  const [currentOperator, setCurrentOperator] = useState<StaffMember>(() => staff[0] || INITIAL_STAFF[0]);

  const [tables, setTables] = useState<DiningTable[]>(() => {
    try {
      const saved = window.localStorage.getItem(TABLES_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as DiningTable[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_TABLES;
  });
  const [activeTableId, setActiveTableId] = useState<string>('t-3');
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = window.localStorage.getItem(PRODUCTS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Product[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_PRODUCTS;
  });

  const [balcaoCart, setBalcaoCart] = useState<CartItem[]>(initialBalcaoCart);
  const [balcaoWeightKg, setBalcaoWeightKg] = useState<number>(0.5);

  const [ovenBatches, setOvenBatches] = useState<OvenBatch[]>(INITIAL_OVEN_BATCHES);
  const [kdsTickets, setKdsTickets] = useState<KdsTicket[]>(INITIAL_KDS_TICKETS);
  const [cakeOrders, setCakeOrders] = useState<CakeOrder[]>(INITIAL_CAKE_ORDERS);

  const [stocks, setStocks] = useState<StockItem[]>(() => {
    try {
      const saved = window.localStorage.getItem(STOCKS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as StockItem[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_STOCKS;
  });
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([
    {
      id: 'sm-1',
      itemId: 'st-croissant',
      itemName: 'Croissant Tradicional Cru (Cx 40)',
      type: 'Entrada',
      qtyDelta: 4,
      reason: 'Compra Moagem Ceres S.A.',
      costImpact: 76.8,
      operator: 'Tiago R.',
      timestamp: 'Hoje 06:40',
    },
    {
      id: 'sm-2',
      itemId: 'st-leite',
      itemName: 'Leite Gordo Vigor 1L (Cx 12)',
      type: 'Quebra',
      qtyDelta: -2,
      reason: 'Prazo Validade',
      costImpact: -2.1,
      operator: 'Carlos M.',
      timestamp: 'Ontem 16:30',
    },
  ]);

  const [recipes] = useState<ProductionRecipe[]>(INITIAL_RECIPES);
  const [producedBatchesToday, setProducedBatchesToday] = useState<number>(14);

  const [wasteLogs, setWasteLogs] = useState<WasteLog[]>(INITIAL_WASTE_LOGS);
  const [supplierInvoices, setSupplierInvoices] = useState<SupplierInvoice[]>(INITIAL_SUPPLIER_INVOICES);
  const [allergenMatrix] = useState<AllergenMatrixRow[]>(INITIAL_ALLERGEN_MATRIX);
  const [clients, setClients] = useState<ClientProfile[]>(INITIAL_CLIENTS);
  const [fiscalDocs, setFiscalDocs] = useState<FiscalDocument[]>(INITIAL_FISCAL_DOCS);

  const [shiftOpen, setShiftOpen] = useState<boolean>(true);
  const [shiftOpenedAt, setShiftOpenedAt] = useState<string>('Hoje 07:30');
  const [openingFloat, setOpeningFloat] = useState<number>(150);
  const [shiftCashSales, setShiftCashSales] = useState<number>(342.8);
  const [shiftCardSales, setShiftCardSales] = useState<number>(618.5);
  const [shiftMbWaySales, setShiftMbWaySales] = useState<number>(194.2);
  const [shiftCreditSales, setShiftCreditSales] = useState<number>(84.0);
  const [cashMovements, setCashMovements] = useState<CashMovement[]>([
    {
      id: 'cm-1',
      type: 'Sangria',
      amount: 100,
      reason: 'Depósito Cofre Manhã',
      operator: 'Ana Paula',
      timestamp: 'Hoje 11:30',
    },
  ]);
  const [zReports, setZReports] = useState<ZReportRecord[]>([]);

  const [storeSettings, setStoreSettings] = useState<StoreSettings>(() => {
    try {
      const saved = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<StoreSettings>;
        return {
          ...INITIAL_STORE_SETTINGS,
          ...parsed,
          ivaRates:
            Array.isArray(parsed.ivaRates) && parsed.ivaRates.length > 0
              ? parsed.ivaRates
              : INITIAL_IVA_RATES,
          categories:
            Array.isArray(parsed.categories) && parsed.categories.length > 0
              ? parsed.categories
              : INITIAL_CATEGORIES,
          tableAreas:
            Array.isArray(parsed.tableAreas) && parsed.tableAreas.length > 0
              ? parsed.tableAreas
              : INITIAL_TABLE_AREAS,
          theme: { ...DEFAULT_STORE_THEME, ...(parsed.theme || {}) },
        };
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_STORE_SETTINGS;
  });
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  useEffect(() => {
    applyThemeToDocument(storeSettings.theme);
    try {
      window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(storeSettings));
    } catch {
      // ignore storage errors
    }
  }, [storeSettings]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(staff));
    } catch {
      // ignore storage errors
    }
  }, [staff]);

  useEffect(() => {
    try {
      window.localStorage.setItem(PRODUCTS_STORAGE_KEY, JSON.stringify(products));
    } catch {
      // ignore storage errors
    }
  }, [products]);

  useEffect(() => {
    try {
      window.localStorage.setItem(TABLES_STORAGE_KEY, JSON.stringify(tables));
    } catch {
      // ignore storage errors
    }
  }, [tables]);

  useEffect(() => {
    try {
      window.localStorage.setItem(STOCKS_STORAGE_KEY, JSON.stringify(stocks));
    } catch {
      // ignore storage errors
    }
  }, [stocks]);

  const showToast = (
    title: string,
    subtitle?: string,
    type: ToastMessage['type'] = 'success'
  ) => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-2), { id, title, subtitle, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  };

  const dismissToast = (id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  };

  const allowedScreens = resolveMemberAllowedScreens(currentOperator);

  const hasScreenAccess = (screen: ScreenId): boolean =>
    memberCanAccessScreen(currentOperator, screen);

  const navigateToScreen = (screen: ScreenId) => {
    if (!memberCanAccessScreen(currentOperator, screen)) {
      showToast(
        'Acesso restrito',
        `O perfil "${currentOperator.role}" não tem permissão para esta vista`,
        'warning'
      );
      return;
    }
    setActiveScreen(screen);
  };

  const loginWithPin = (pin: string, targetScreen?: ScreenId): boolean => {
    if (pin.length < 4) return false;
    const found = staff.find((s) => s.active && s.pin === pin);
    if (!found) {
      return false;
    }
    const foundAllowed = resolveMemberAllowedScreens(found);
    const candidate = targetScreen || found.defaultScreen;
    const landing = memberCanAccessScreen(found, candidate)
      ? candidate
      : foundAllowed[0] || 'mesas';

    setCurrentOperator(found);
    setActiveScreen(landing);
    showToast(`Turno iniciado: ${found.name}`, found.role, 'success');
    return true;
  };

  const logoutToPin = () => {
    setActiveScreen('login');
  };

  const openTable = (tableId: string) => {
    setTables((prev) =>
      prev.map((t) => {
        if (t.id !== tableId) return t;
        if (t.status === 'Livre') {
          return {
            ...t,
            status: 'Ocupada',
            occupiedSince: new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
            guests: Math.min(t.seats, 2),
            waiter: currentOperator.name,
          };
        }
        return t;
      })
    );
    setActiveTableId(tableId);
    setActiveScreen('pedido');
  };

  const addToTableCart = (tableId: string, product: Product, qty = 1) => {
    setTables((prev) =>
      prev.map((t) => {
        if (t.id !== tableId) return t;
        const existing = t.cart.find((c) => c.productId === product.id && !c.sentToKitchen);
        let nextCart: CartItem[];
        if (existing) {
          nextCart = t.cart.map((c) =>
            c.id === existing.id ? { ...c, qty: round2(c.qty + qty) } : c
          );
        } else {
          nextCart = [
            ...t.cart,
            {
              id: `ci-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
              productId: product.id,
              name: product.name,
              unitPrice: product.price,
              qty,
              unit: product.unit,
              ivaRate: product.ivaRate,
              image: product.image,
              sentToKitchen: false,
            },
          ];
        }
        return {
          ...t,
          status: t.status === 'Livre' ? 'Ocupada' : t.status,
          occupiedSince:
            t.occupiedSince ||
            new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' }),
          waiter: t.waiter || currentOperator.name,
          cart: nextCart,
        };
      })
    );
  };

  const updateTableItemQty = (tableId: string, itemId: string, delta: number) => {
    setTables((prev) =>
      prev.map((t) => {
        if (t.id !== tableId) return t;
        const nextCart = t.cart
          .map((item) =>
            item.id === itemId ? { ...item, qty: round2(item.qty + delta) } : item
          )
          .filter((item) => item.qty > 0);
        return {
          ...t,
          status: nextCart.length === 0 ? 'Livre' : t.status,
          cart: nextCart,
        };
      })
    );
  };

  const removeTableItem = (tableId: string, itemId: string) => {
    setTables((prev) =>
      prev.map((t) => {
        if (t.id !== tableId) return t;
        const nextCart = t.cart.filter((item) => item.id !== itemId);
        return {
          ...t,
          status: nextCart.length === 0 ? 'Livre' : t.status,
          cart: nextCart,
        };
      })
    );
  };

  const sendTableToKitchen = (tableId: string) => {
    const table = tables.find((t) => t.id === tableId);
    if (!table || table.cart.length === 0) return;

    const unsent = table.cart.filter((i) => !i.sentToKitchen);
    const itemsToDispatch = unsent.length > 0 ? unsent : table.cart.slice(-3);

    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? { ...t, cart: t.cart.map((c) => ({ ...c, sentToKitchen: true })) }
          : t
      )
    );

    const newTicket: KdsTicket = {
      id: `kds-${Date.now()}`,
      code: table.code,
      channel: 'Mesa',
      areaLabel: table.area,
      elapsedMinutes: 0,
      status: 'Em Preparação',
      items: itemsToDispatch.map((i) => ({
        id: `ki-${i.id}`,
        name: i.name,
        qty: i.qty,
        note: i.note,
        done: false,
      })),
    };
    setKdsTickets((prev) => [newTicket, ...prev]);
    showToast(`Pedido enviado à Cozinha (${table.code})`, `${itemsToDispatch.length} artigo(s) no KDS`, 'info');
  };

  const requestTableBill = (tableId: string) => {
    const table = tables.find((t) => t.id === tableId);
    if (!table) return;
    const total = getTableTotal(table);
    const net = round2(
      table.cart.reduce((acc, i) => acc + (i.unitPrice * i.qty) / (1 + i.ivaRate / 100), 0)
    );
    const iva = round2(total - net);
    setTables((prev) =>
      prev.map((t) => (t.id === tableId ? { ...t, status: 'Conta Pedida' } : t))
    );
    const cmDoc: FiscalDocument = {
      id: `fd-${Date.now()}`,
      number: `CM 2026/00${320 + fiscalDocs.length}`,
      atcud: `ATCUD:CM92L10-00${320 + fiscalDocs.length}`,
      type: 'CM',
      typeLabel: 'Consulta Mesa',
      dateTime: 'Agora',
      clientName: `Mesa ${table.code} (${table.area})`,
      clientNif: '999 999 990',
      paymentMethod: 'Por Liquidar',
      netTotal: net,
      ivaTotal: iva,
      grossTotal: total,
      status: 'Comunicado AT',
      hash4: Math.random().toString(36).substring(2, 6).toUpperCase(),
    };
    setFiscalDocs((prev) => [cmDoc, ...prev]);
    showToast(`Consulta de Mesa emitida (${table.code})`, `${formatEUR(total)} • Mesa marcada como Conta Pedida`, 'info');
  };

  const recordPaymentTotals = (method: PaymentMethod, gross: number) => {
    if (method === 'Numerário') setShiftCashSales((s) => round2(s + gross));
    else if (method === 'Multibanco') setShiftCardSales((s) => round2(s + gross));
    else if (method === 'MB WAY') setShiftMbWaySales((s) => round2(s + gross));
    else setShiftCreditSales((s) => round2(s + gross));
  };

  const createFiscalReceipt = (
    items: CartItem[],
    method: PaymentMethod,
    nif: string,
    labelFallback: string,
    preferFT = false
  ): FiscalDocument => {
    const gross = round2(items.reduce((acc, i) => acc + i.unitPrice * i.qty, 0));
    const net = round2(
      items.reduce((acc, i) => acc + (i.unitPrice * i.qty) / (1 + i.ivaRate / 100), 0)
    );
    const iva = round2(gross - net);
    const cleanNif = nif.trim() || '999 999 990';
    const isFT = preferFT || (cleanNif !== '999 999 990' && cleanNif !== '999999990');
    const seq = 1483 + fiscalDocs.length;
    const type = isFT ? 'FT' : 'FR';
    const doc: FiscalDocument = {
      id: `fd-${Date.now()}`,
      number: `${type} 2026/0${seq}`,
      atcud: `ATCUD:JF84K29-0${seq}`,
      type,
      typeLabel: isFT ? 'Fatura' : 'Fatura-Recibo',
      dateTime: 'Agora',
      clientName:
        cleanNif === '999 999 990' || cleanNif === '999999990'
          ? labelFallback
          : `Cliente NIF ${cleanNif}`,
      clientNif: cleanNif,
      paymentMethod: method,
      netTotal: net,
      ivaTotal: iva,
      grossTotal: gross,
      status: storeSettings.autoSendAtWebservice ? 'Comunicado AT' : 'Pendente AT',
      hash4: Math.random().toString(36).substring(2, 6).toUpperCase(),
    };
    setFiscalDocs((prev) => [doc, ...prev]);
    recordPaymentTotals(method, gross);
    return doc;
  };

  const payTableOrder = (
    tableId: string,
    method: PaymentMethod,
    nif: string,
    emitInvoice: boolean
  ): FiscalDocument => {
    const table = tables.find((t) => t.id === tableId)!;
    const doc = createFiscalReceipt(
      table.cart,
      method,
      nif,
      `Consumidor Final (${table.code})`,
      emitInvoice
    );
    setTables((prev) =>
      prev.map((t) =>
        t.id === tableId
          ? { ...t, status: 'Livre', cart: [], occupiedSince: undefined, guests: undefined }
          : t
      )
    );
    showToast(
      `Mesa ${table.code} liquidada (${doc.number})`,
      `${formatEUR(doc.grossTotal)} via ${method}`,
      'success'
    );
    return doc;
  };

  const addToBalcaoCart = (product: Product) => {
    const qtyToAdd = product.unit === 'kg' ? balcaoWeightKg : 1;
    setBalcaoCart((prev) => {
      const existing = prev.find((i) => i.productId === product.id);
      if (existing) {
        return prev.map((i) =>
          i.id === existing.id ? { ...i, qty: round2(i.qty + qtyToAdd) } : i
        );
      }
      return [
        ...prev,
        {
          id: `bc-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
          productId: product.id,
          name: product.name,
          unitPrice: product.price,
          qty: qtyToAdd,
          unit: product.unit,
          ivaRate: product.ivaRate,
          image: product.image,
        },
      ];
    });
  };

  const updateBalcaoItemQty = (itemId: string, delta: number) => {
    setBalcaoCart((prev) =>
      prev
        .map((i) => {
          if (i.id !== itemId) return i;
          const step = i.unit === 'kg' ? delta * 0.25 : delta;
          return { ...i, qty: round2(i.qty + step) };
        })
        .filter((i) => i.qty > 0.01)
    );
  };

  const clearBalcaoCart = () => setBalcaoCart([]);

  const payBalcaoOrder = (
    method: PaymentMethod,
    nif: string,
    emitInvoice = false
  ): FiscalDocument | null => {
    if (balcaoCart.length === 0) return null;
    const doc = createFiscalReceipt(balcaoCart, method, nif, 'Consumidor Final', emitInvoice);
    setBalcaoCart([]);
    showToast(`Venda concluída — ${doc.number}`, `${formatEUR(doc.grossTotal)} (${method})`, 'success');
    return doc;
  };

  const advanceOvenBatch = (batchId: string) => {
    setOvenBatches((prev) =>
      prev.map((b) =>
        b.id === batchId
          ? { ...b, remainingMinutes: 0, status: 'Pronto', badgeColor: 'emerald' }
          : b
      )
    );
    showToast('Fornada pronta e notificada ao Balcão', undefined, 'success');
  };

  const addOvenBatch = (name: string, trayCount: string, totalMinutes: number) => {
    const batch: OvenBatch = {
      id: `ov-${Date.now()}`,
      name,
      trayCount,
      remainingMinutes: totalMinutes,
      totalMinutes,
      status: 'No Forno',
      badgeColor: 'teal',
    };
    setOvenBatches((prev) => [batch, ...prev]);
    showToast(`Nova fornada iniciada: ${name}`, `${trayCount} • ${totalMinutes} min`, 'info');
  };

  const toggleKdsItem = (ticketId: string, itemId: string) => {
    setKdsTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        return {
          ...t,
          items: t.items.map((it) => (it.id === itemId ? { ...it, done: !it.done } : it)),
        };
      })
    );
  };

  const advanceKdsTicket = (ticketId: string) => {
    setKdsTickets((prev) =>
      prev.map((t) => {
        if (t.id !== ticketId) return t;
        if (t.status === 'Atraso' || t.status === 'Em Preparação') {
          return {
            ...t,
            status: 'Pronto',
            items: t.items.map((it) => ({ ...it, done: true })),
          };
        }
        return { ...t, status: 'Entregue' };
      })
    );
    showToast('Estado KDS atualizado', undefined, 'success');
  };

  const createCakeOrder = (order: Omit<CakeOrder, 'id' | 'code'>): CakeOrder => {
    const seq = 108 + cakeOrders.length - 4;
    const newOrder: CakeOrder = {
      ...order,
      id: `enc-${Date.now()}`,
      code: `#ENC-${seq}`,
    };
    setCakeOrders((prev) => [newOrder, ...prev]);
    if (order.depositPaid > 0) {
      recordPaymentTotals(order.paymentMethodDeposit, order.depositPaid);
    }
    showToast(
      `Encomenda ${newOrder.code} registada`,
      `Sinal de ${formatEUR(order.depositPaid)} recebido`,
      'success'
    );
    return newOrder;
  };

  const updateCakeOrderStatus = (orderId: string, status: CakeOrderStatus) => {
    setCakeOrders((prev) =>
      prev.map((o) => (o.id === orderId ? { ...o, status } : o))
    );
    showToast(`Encomenda atualizada para ${status}`, undefined, 'info');
  };

  const collectCakeBalance = (orderId: string, method: PaymentMethod) => {
    const order = cakeOrders.find((o) => o.id === orderId);
    if (!order || order.balancePaid) return;
    const remaining = round2(order.total - order.depositPaid);
    recordPaymentTotals(method, remaining);
    const seq = 1483 + fiscalDocs.length;
    const defaultTaxRate =
      storeSettings.ivaRates.find((r) => r.code === 'INT')?.rate ??
      storeSettings.ivaRates[0]?.rate ??
      13;
    const docNet = round2(order.total / (1 + defaultTaxRate / 100));
    const doc: FiscalDocument = {
      id: `fd-${Date.now()}`,
      number: `FT 2026/0${seq}`,
      atcud: `ATCUD:JF84K29-0${seq}`,
      type: 'FT',
      typeLabel: 'Fatura',
      dateTime: 'Agora',
      clientName: order.clientName,
      clientNif: order.clientNif || '999 999 990',
      paymentMethod: method,
      netTotal: docNet,
      ivaTotal: round2(order.total - docNet),
      grossTotal: order.total,
      status: 'Comunicado AT',
      hash4: Math.random().toString(36).substring(2, 6).toUpperCase(),
    };
    setFiscalDocs((prev) => [doc, ...prev]);
    setCakeOrders((prev) =>
      prev.map((o) =>
        o.id === orderId ? { ...o, balancePaid: true, status: 'Entregue' } : o
      )
    );
    showToast(
      `Saldo cobrado & Fatura ${doc.number} emitida`,
      `${formatEUR(remaining)} via ${method}`,
      'success'
    );
  };

  const adjustStock = (
    stockId: string,
    delta: number,
    type: StockMovement['type'],
    reason: string,
    costImpact?: number
  ) => {
    const target = stocks.find((s) => s.id === stockId);
    if (!target) return;
    const nextQty = Math.max(0, round2(target.currentQty + delta));
    setStocks((prev) =>
      prev.map((s) =>
        s.id === stockId ? { ...s, currentQty: nextQty, lastUpdated: 'Agora' } : s
      )
    );
    const mov: StockMovement = {
      id: `sm-${Date.now()}`,
      itemId: stockId,
      itemName: target.name,
      type,
      qtyDelta: delta,
      reason,
      costImpact: costImpact ?? round2(delta * target.unitCost),
      operator: currentOperator.name,
      timestamp: 'Agora',
    };
    setStockMovements((prev) => [mov, ...prev]);
    showToast(
      `Stock atualizado: ${target.name}`,
      `${delta >= 0 ? '+' : ''}${delta} ${target.unit} • Novo saldo: ${nextQty}`,
      'success'
    );
  };

  const addStockItem = (item: Omit<StockItem, 'id' | 'lastUpdated'>) => {
    const newItem: StockItem = {
      ...item,
      id: `st-${Date.now()}`,
      lastUpdated: 'Agora',
    };
    setStocks((prev) => [newItem, ...prev]);
    showToast(`Artigo de stock criado: ${newItem.name}`, undefined, 'success');
  };

  const updateStockItem = (id: string, patch: Partial<StockItem>) => {
    setStocks((prev) =>
      prev.map((s) => (s.id === id ? { ...s, ...patch, lastUpdated: 'Agora' } : s))
    );
    showToast('Artigo de stock atualizado', undefined, 'success');
  };

  const recordProduction = (recipeId: string, batches: number) => {
    const rec = recipes.find((r) => r.id === recipeId);
    if (!rec) return;
    setProducedBatchesToday((c) => c + batches);
    // Deduct matching stock ingredients where available
    setStocks((prev) =>
      prev.map((s) => {
        const ing = rec.ingredients.find((i) => i.stockId === s.id);
        if (!ing) return s;
        return {
          ...s,
          currentQty: Math.max(0, round2(s.currentQty - ing.qtyPerBatch * batches * 0.2)),
          lastUpdated: 'Agora',
        };
      })
    );
    showToast(
      `Produção registada: ${batches} fornada(s) de ${rec.name}`,
      `${batches * rec.yieldCount} unidades produzidas e stock abatido`,
      'success'
    );
  };

  const recordWaste = (entry: Omit<WasteLog, 'id' | 'timestamp' | 'operator'>) => {
    const log: WasteLog = {
      ...entry,
      id: `w-${Date.now()}`,
      timestamp: 'Agora',
      operator: currentOperator.name,
    };
    setWasteLogs((prev) => [log, ...prev]);
    if (entry.stockId) {
      adjustStock(entry.stockId, -entry.qty, 'Quebra', entry.reason, -entry.costLoss);
    } else {
      showToast(`Quebra registada: ${entry.itemName}`, `${formatEUR(entry.costLoss)} abatidos`, 'warning');
    }
  };

  const voidWaste = (wasteId: string) => {
    setWasteLogs((prev) =>
      prev.map((w) => (w.id === wasteId ? { ...w, voided: true } : w))
    );
    showToast('Registo de quebra anulado', undefined, 'info');
  };

  const recordSupplierPurchase = (invoice: Omit<SupplierInvoice, 'id'>) => {
    const inv: SupplierInvoice = {
      ...invoice,
      id: `sup-${Date.now()}`,
    };
    setSupplierInvoices((prev) => [inv, ...prev]);
    showToast(`Fatura fornecedor registada: ${inv.invoiceNumber}`, formatEUR(inv.total), 'success');
  };

  const stampClientCard = (clientId: string) => {
    setClients((prev) =>
      prev.map((c) => {
        if (c.id !== clientId) return c;
        const nextStamps = c.stamps >= c.maxStamps ? 1 : c.stamps + 1;
        return { ...c, stamps: nextStamps, lastVisit: 'Agora' };
      })
    );
    showToast('Carimbo digital atribuído ao cartão fidelidade', undefined, 'success');
  };

  const settleClientCredit = (clientId: string, method: PaymentMethod) => {
    const client = clients.find((c) => c.id === clientId);
    if (!client || client.creditBalance <= 0) return;
    const paid = client.creditBalance;
    recordPaymentTotals(method, paid);
    setClients((prev) =>
      prev.map((c) =>
        c.id === clientId ? { ...c, creditBalance: 0, lastVisit: 'Agora' } : c
      )
    );
    showToast(`Conta-corrente liquidada (${client.name})`, `${formatEUR(paid)} via ${method}`, 'success');
  };

  const addClient = (
    client: Omit<ClientProfile, 'id' | 'stamps' | 'maxStamps' | 'totalSpent' | 'lastVisit'>
  ) => {
    const created: ClientProfile = {
      ...client,
      id: `cl-${Date.now()}`,
      stamps: 0,
      maxStamps: 10,
      totalSpent: 0,
      lastVisit: 'Agora',
    };
    setClients((prev) => [created, ...prev]);
    showToast(`Cliente criado: ${created.name}`, undefined, 'success');
  };

  const emitCreditNote = (docId: string) => {
    const orig = fiscalDocs.find((d) => d.id === docId);
    if (!orig) return;
    const seq = 45 + fiscalDocs.filter((d) => d.type === 'NC').length;
    const nc: FiscalDocument = {
      id: `fd-${Date.now()}`,
      number: `NC 2026/000${seq}`,
      atcud: `ATCUD:NC11D08-000${seq}`,
      type: 'NC',
      typeLabel: 'Nota de Crédito',
      dateTime: 'Agora',
      clientName: orig.clientName,
      clientNif: orig.clientNif,
      paymentMethod: 'Estorno',
      netTotal: -Math.abs(orig.netTotal),
      ivaTotal: -Math.abs(orig.ivaTotal),
      grossTotal: -Math.abs(orig.grossTotal),
      status: 'Comunicado AT',
      hash4: Math.random().toString(36).substring(2, 6).toUpperCase(),
    };
    setFiscalDocs((prev) => [nc, ...prev]);
    showToast(`Nota de Crédito ${nc.number} emitida`, `Ref. ${orig.number}`, 'info');
  };

  const resendFiscalAT = (docId: string) => {
    setFiscalDocs((prev) =>
      prev.map((d) => (d.id === docId ? { ...d, status: 'Comunicado AT' } : d))
    );
    showToast('Documento comunicado à AT via Webservice', 'Estado validado', 'success');
  };

  const billGuiaRemessa = (docId: string) => {
    const orig = fiscalDocs.find((d) => d.id === docId);
    if (!orig) return;
    const seq = 1483 + fiscalDocs.length;
    const ft: FiscalDocument = {
      ...orig,
      id: `fd-${Date.now()}`,
      number: `FT 2026/0${seq}`,
      atcud: `ATCUD:JF84K29-0${seq}`,
      type: 'FT',
      typeLabel: 'Fatura',
      dateTime: 'Agora',
      paymentMethod: 'Multibanco',
      status: 'Comunicado AT',
    };
    setFiscalDocs((prev) => [ft, ...prev]);
    showToast(`Fatura ${ft.number} emitida a partir de ${orig.number}`, undefined, 'success');
  };

  const recordCashMovement = (type: 'Sangria' | 'Reforço', amount: number, reason: string) => {
    if (amount <= 0) return;
    const mov: CashMovement = {
      id: `cm-${Date.now()}`,
      type,
      amount: round2(amount),
      reason,
      operator: currentOperator.name,
      timestamp: 'Agora',
    };
    setCashMovements((prev) => [mov, ...prev]);
    showToast(`${type} registada: ${formatEUR(amount)}`, reason, 'info');
  };

  const openShift = (floatAmount: number) => {
    const cleanFloat = Math.max(0, round2(floatAmount));
    const nowTime = new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });
    setOpeningFloat(cleanFloat);
    setShiftCashSales(0);
    setShiftCardSales(0);
    setShiftMbWaySales(0);
    setShiftCreditSales(0);
    setCashMovements([]);
    setShiftOpenedAt(`Hoje ${nowTime}`);
    setShiftOpen(true);
    showToast('Caixa Aberta', `Fundo de maneio: ${formatEUR(cleanFloat)}`, 'success');
  };

  const closeShiftZReport = (countedCash: number, varianceNote?: string) => {
    const cleanCounted = Math.max(0, round2(countedCash));
    const movementsNet = round2(
      cashMovements.reduce((s, m) => s + (m.type === 'Reforço' ? m.amount : -m.amount), 0)
    );
    const expectedCash = round2(openingFloat + shiftCashSales + movementsNet);
    const diff = round2(cleanCounted - expectedCash);
    const totalSales = round2(shiftCashSales + shiftCardSales + shiftMbWaySales + shiftCreditSales);
    const nowTime = new Date().toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit' });

    const record: ZReportRecord = {
      id: `z-${Date.now()}`,
      openedAt: shiftOpenedAt,
      closedAt: `Hoje ${nowTime}`,
      operator: currentOperator.name,
      openingFloat,
      cashSales: shiftCashSales,
      cardSales: shiftCardSales,
      mbWaySales: shiftMbWaySales,
      creditSales: shiftCreditSales,
      movementsNet,
      expectedCash,
      countedCash: cleanCounted,
      diff,
      varianceNote: varianceNote?.trim() || undefined,
      totalSales,
    };

    setZReports((prev) => [record, ...prev]);
    setShiftOpen(false);
    showToast(
      'Z-Report Emitido & Caixa Fechada',
      `Contado: ${formatEUR(cleanCounted)} • Diferença: ${diff >= 0 ? '+' : ''}${formatEUR(diff)}`,
      'success'
    );
  };

  const addCatalogProduct = (product: Omit<Product, 'id'>) => {
    const created: Product = { ...product, id: `pr-${Date.now()}` };
    setProducts((prev) => [created, ...prev]);
    if (product.category && !storeSettings.categories.includes(product.category)) {
      setStoreSettings((prev) => ({
        ...prev,
        categories: [...prev.categories, product.category],
      }));
    }
    showToast(`Artigo adicionado ao POS: ${created.name}`, formatEUR(created.price), 'success');
  };

  const updateCatalogProduct = (id: string, patch: Partial<Omit<Product, 'id'>>) => {
    setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    showToast('Artigo atualizado na carta', undefined, 'success');
  };

  const removeCatalogProduct = (id: string) => {
    const target = products.find((p) => p.id === id);
    if (!target) return;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    showToast(`Artigo removido: ${target.name}`, undefined, 'info');
  };

  const addTable = (code: string, area: TableArea, seats: number) => {
    const created: DiningTable = {
      id: `t-${Date.now()}`,
      code: code.toUpperCase(),
      area,
      seats,
      status: 'Livre',
      cart: [],
    };
    setTables((prev) => [...prev, created]);
    if (area && !storeSettings.tableAreas.includes(area)) {
      setStoreSettings((prev) => ({ ...prev, tableAreas: [...prev.tableAreas, area] }));
    }
    showToast(`Mesa ${created.code} criada (${area})`, `${seats} lugares`, 'success');
  };

  const updateTable = (id: string, patch: Partial<Omit<DiningTable, 'id' | 'cart'>>) => {
    setTables((prev) =>
      prev.map((t) =>
        t.id === id
          ? { ...t, ...patch, code: patch.code ? patch.code.toUpperCase() : t.code }
          : t
      )
    );
    showToast('Mesa atualizada', undefined, 'success');
  };

  const removeTable = (id: string): boolean => {
    const target = tables.find((t) => t.id === id);
    if (!target) return false;
    if (target.status !== 'Livre' || target.cart.length > 0) {
      showToast('Mesa ocupada', 'Liquide ou liberte a mesa antes de a apagar', 'warning');
      return false;
    }
    setTables((prev) => prev.filter((t) => t.id !== id));
    showToast(`Mesa ${target.code} removida`, undefined, 'info');
    return true;
  };

  const addIvaRate = (tax: Omit<IvaTaxRate, 'id'>): boolean => {
    const cleanName = tax.name.trim();
    const cleanCode = tax.code.trim().toUpperCase() || 'TAX';
    const rateNum = Number(tax.rate);
    if (!cleanName || Number.isNaN(rateNum) || rateNum < 0 || rateNum > 100) {
      showToast('Taxa IVA inválida', 'Indique um nome e percentagem entre 0% e 100%', 'warning');
      return false;
    }
    if (storeSettings.ivaRates.some((r) => r.rate === rateNum && r.name.toLowerCase() === cleanName.toLowerCase())) {
      showToast('Taxa já existente', `${cleanName} (${rateNum}%) já está configurada`, 'warning');
      return false;
    }
    const created: IvaTaxRate = {
      id: `iva-${Date.now()}`,
      name: cleanName,
      rate: rateNum,
      code: cleanCode,
    };
    setStoreSettings((prev) => ({
      ...prev,
      ivaRates: [...prev.ivaRates, created].sort((a, b) => a.rate - b.rate),
    }));
    showToast(`Taxa IVA criada: ${created.rate}%`, `${created.name} (${created.code})`, 'success');
    return true;
  };

  const updateIvaRate = (id: string, patch: Partial<Omit<IvaTaxRate, 'id'>>): boolean => {
    const current = storeSettings.ivaRates.find((r) => r.id === id);
    if (!current) return false;
    const nextRate = patch.rate !== undefined ? Number(patch.rate) : current.rate;
    const nextName = patch.name !== undefined ? patch.name.trim() : current.name;
    const nextCode = patch.code !== undefined ? patch.code.trim().toUpperCase() : current.code;
    if (!nextName || Number.isNaN(nextRate) || nextRate < 0 || nextRate > 100) {
      showToast('Taxa IVA inválida', 'Verifique o nome e valor da taxa', 'warning');
      return false;
    }
    setStoreSettings((prev) => ({
      ...prev,
      ivaRates: prev.ivaRates
        .map((r) => (r.id === id ? { ...r, name: nextName, rate: nextRate, code: nextCode || r.code } : r))
        .sort((a, b) => a.rate - b.rate),
    }));
    // Update matching products if rate percentage changed
    if (patch.rate !== undefined && nextRate !== current.rate) {
      setProducts((prev) =>
        prev.map((p) => (p.ivaRate === current.rate ? { ...p, ivaRate: nextRate } : p))
      );
    }
    showToast(`Taxa IVA atualizada: ${nextRate}%`, nextName, 'success');
    return true;
  };

  const removeIvaRate = (id: string): boolean => {
    if (storeSettings.ivaRates.length <= 1) {
      showToast('Operação bloqueada', 'Tem de existir pelo menos 1 taxa de IVA configurada', 'warning');
      return false;
    }
    const target = storeSettings.ivaRates.find((r) => r.id === id);
    if (!target) return false;
    setStoreSettings((prev) => ({
      ...prev,
      ivaRates: prev.ivaRates.filter((r) => r.id !== id),
    }));
    showToast(`Taxa ${target.rate}% removida`, undefined, 'info');
    return true;
  };

  const addCategory = (name: string): boolean => {
    const clean = name.trim();
    if (!clean) return false;
    if (storeSettings.categories.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      showToast('Categoria já existe', clean, 'warning');
      return false;
    }
    setStoreSettings((prev) => ({
      ...prev,
      categories: [...prev.categories, clean],
    }));
    showToast(`Categoria adicionada: ${clean}`, undefined, 'success');
    return true;
  };

  const removeCategory = (name: string): boolean => {
    if (storeSettings.categories.length <= 1) {
      showToast('Mínimo 1 categoria', 'Tem de existir pelo menos uma categoria ativa', 'warning');
      return false;
    }
    setStoreSettings((prev) => ({
      ...prev,
      categories: prev.categories.filter((c) => c !== name),
    }));
    showToast(`Categoria removida: ${name}`, undefined, 'info');
    return true;
  };

  const addTableArea = (name: string): boolean => {
    const clean = name.trim();
    if (!clean) return false;
    if (storeSettings.tableAreas.some((a) => a.toLowerCase() === clean.toLowerCase())) {
      showToast('Sala já existe', clean, 'warning');
      return false;
    }
    setStoreSettings((prev) => ({
      ...prev,
      tableAreas: [...prev.tableAreas, clean],
    }));
    showToast(`Sala criada: ${clean}`, undefined, 'success');
    return true;
  };

  const removeTableArea = (name: string): boolean => {
    if (storeSettings.tableAreas.length <= 1) {
      showToast('Mínimo 1 sala', 'Tem de existir pelo menos uma sala/área', 'warning');
      return false;
    }
    setStoreSettings((prev) => ({
      ...prev,
      tableAreas: prev.tableAreas.filter((a) => a !== name),
    }));
    showToast(`Sala removida: ${name}`, undefined, 'info');
    return true;
  };

  const addStaffMember = (member: Omit<StaffMember, 'id'>): boolean => {
    const cleanPin = member.pin.replace(/\D/g, '');
    if (cleanPin.length !== 4) {
      showToast('PIN inválido', 'O PIN deve ter exatamente 4 dígitos numéricos', 'warning');
      return false;
    }
    const conflict = staff.find((s) => s.pin === cleanPin);
    if (conflict) {
      showToast('PIN indisponível', 'Este PIN já está atribuído a outro operador', 'warning');
      return false;
    }
    const nextAllowed =
      member.allowedScreens && member.allowedScreens.length > 0
        ? member.allowedScreens
        : ALL_POS_SCREENS;
    const nextDefault = nextAllowed.includes(member.defaultScreen)
      ? member.defaultScreen
      : nextAllowed[0];

    const created: StaffMember = {
      ...member,
      pin: cleanPin,
      allowedScreens: nextAllowed,
      defaultScreen: nextDefault,
      id: `st-${Date.now()}`,
    };
    setStaff((prev) => [...prev, created]);
    showToast(
      `Colaborador adicionado: ${created.name}`,
      `${created.role} • ${created.allowedScreens.length} vista(s)`,
      'success'
    );
    return true;
  };

  const updateStaffMember = (id: string, patch: Partial<Omit<StaffMember, 'id'>>): boolean => {
    const target = staff.find((s) => s.id === id);
    if (!target) return false;

    const nextPatch = { ...patch };
    if (nextPatch.pin !== undefined) {
      const cleanPin = nextPatch.pin.replace(/\D/g, '');
      if (cleanPin.length !== 4) {
        showToast('PIN inválido', 'O PIN deve ter exatamente 4 dígitos numéricos', 'warning');
        return false;
      }
      const conflict = staff.find((s) => s.id !== id && s.pin === cleanPin);
      if (conflict) {
        showToast('PIN indisponível', 'Este PIN já está atribuído a outro operador', 'warning');
        return false;
      }
      nextPatch.pin = cleanPin;
    }

    if (nextPatch.name !== undefined) {
      const trimmed = nextPatch.name.trim();
      if (!trimmed) {
        showToast('Nome obrigatório', 'Indique o nome do colaborador', 'warning');
        return false;
      }
      const parts = trimmed.split(/\s+/);
      nextPatch.name = trimmed;
      nextPatch.initials = (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
    }

    if (nextPatch.allowedScreens !== undefined) {
      if (nextPatch.allowedScreens.length === 0) {
        showToast('Selecione pelo menos 1 vista', 'O operador precisa de acesso a pelo menos um ecrã', 'warning');
        return false;
      }
      const someoneElseHasSettings = staff.some(
        (s) => s.id !== id && s.active && resolveMemberAllowedScreens(s).includes('definicoes')
      );
      if (!nextPatch.allowedScreens.includes('definicoes') && !someoneElseHasSettings) {
        showToast(
          'Definições obrigatórias',
          'Pelo menos um operador ativo tem de manter acesso às Definições',
          'warning'
        );
        return false;
      }
    }

    const updatedMember: StaffMember = { ...target, ...nextPatch };
    const finalAllowed = resolveMemberAllowedScreens(updatedMember);
    if (!finalAllowed.includes(updatedMember.defaultScreen)) {
      updatedMember.defaultScreen = finalAllowed[0];
    }

    setStaff((prev) => prev.map((s) => (s.id === id ? updatedMember : s)));
    if (currentOperator.id === id) {
      setCurrentOperator(updatedMember);
    }
    showToast(
      `Operador atualizado: ${updatedMember.name}`,
      nextPatch.pin
        ? 'Novo PIN atualizado com segurança'
        : `${updatedMember.role} • ${finalAllowed.length} vista(s)`,
      'success'
    );
    return true;
  };

  const removeStaffMember = (id: string): boolean => {
    const target = staff.find((s) => s.id === id);
    if (!target) return false;
    if (staff.length <= 1) {
      showToast('Operação bloqueada', 'Tem de existir pelo menos 1 operador ativo no POS', 'warning');
      return false;
    }
    if (id === currentOperator.id) {
      showToast(
        'Operador em sessão ativa',
        'Troque de utilizador antes de apagar o operador atual',
        'warning'
      );
      return false;
    }
    setStaff((prev) => prev.filter((s) => s.id !== id));
    showToast(`Operador removido: ${target.name}`, undefined, 'info');
    return true;
  };

  const updateStoreSettings = (patch: Partial<StoreSettings>, silent = false) => {
    setStoreSettings((prev) => ({ ...prev, ...patch }));
    if (!silent) {
      showToast('Definições guardadas com sucesso', undefined, 'success');
    }
  };

  const updateStoreTheme = (patch: Partial<StoreTheme>) => {
    setStoreSettings((prev) => ({
      ...prev,
      theme: { ...prev.theme, ...patch },
    }));
  };

  const resetStoreTheme = () => {
    setStoreSettings((prev) => ({
      ...prev,
      brandIcon: INITIAL_STORE_SETTINGS.brandIcon,
      logoDataUrl: undefined,
      theme: DEFAULT_STORE_THEME,
    }));
    showToast('Aparência restaurada para o tema padrão', undefined, 'info');
  };

  return (
    <POSContext.Provider
      value={{
        activeScreen,
        setActiveScreen: navigateToScreen,
        allowedScreens,
        hasScreenAccess,
        staff,
        currentOperator,
        loginWithPin,
        logoutToPin,
        tables,
        activeTableId,
        setActiveTableId,
        openTable,
        addToTableCart,
        updateTableItemQty,
        removeTableItem,
        sendTableToKitchen,
        requestTableBill,
        payTableOrder,
        products,
        addCatalogProduct,
        updateCatalogProduct,
        removeCatalogProduct,
        addTable,
        updateTable,
        removeTable,
        addIvaRate,
        updateIvaRate,
        removeIvaRate,
        addCategory,
        removeCategory,
        addTableArea,
        removeTableArea,
        addStaffMember,
        updateStaffMember,
        removeStaffMember,
        balcaoCart,
        balcaoWeightKg,
        setBalcaoWeightKg,
        addToBalcaoCart,
        updateBalcaoItemQty,
        clearBalcaoCart,
        payBalcaoOrder,
        ovenBatches,
        advanceOvenBatch,
        addOvenBatch,
        kdsTickets,
        toggleKdsItem,
        advanceKdsTicket,
        cakeOrders,
        createCakeOrder,
        updateCakeOrderStatus,
        collectCakeBalance,
        stocks,
        stockMovements,
        adjustStock,
        addStockItem,
        updateStockItem,
        recipes,
        producedBatchesToday,
        recordProduction,
        wasteLogs,
        recordWaste,
        voidWaste,
        supplierInvoices,
        recordSupplierPurchase,
        allergenMatrix,
        clients,
        stampClientCard,
        settleClientCredit,
        addClient,
        fiscalDocs,
        emitCreditNote,
        resendFiscalAT,
        billGuiaRemessa,
        shiftOpen,
        shiftOpenedAt,
        openingFloat,
        shiftCashSales,
        shiftCardSales,
        shiftMbWaySales,
        shiftCreditSales,
        cashMovements,
        zReports,
        openShift,
        recordCashMovement,
        closeShiftZReport,
        storeSettings,
        updateStoreSettings,
        updateStoreTheme,
        resetStoreTheme,
        toasts,
        showToast,
        dismissToast,
      }}
    >
      {children}
    </POSContext.Provider>
  );
};

export function usePOS(): POSContextValue {
  const ctx = useContext(POSContext);
  if (!ctx) throw new Error('usePOS deve ser usado dentro de POSProvider');
  return ctx;
}
