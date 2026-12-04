/**
 * Seed/mock data lives in `seed/pos-data.json` so it can be edited, replaced or
 * later served by an API without touching component code. This module only
 * re-exports it with the app's domain types.
 */
import seed from './seed/pos-data.json';
import type {
  AllergenMatrixRow,
  CakeOrder,
  ClientProfile,
  DiningTable,
  FiscalDocument,
  IvaTaxRate,
  KdsTicket,
  OvenBatch,
  Product,
  ProductionRecipe,
  RolePreset,
  ScreenId,
  StaffMember,
  StockItem,
  StoreSettings,
  StoreTheme,
  SupplierInvoice,
  WasteLog,
} from '../types/pos';

export const DEFAULT_STORE_THEME = seed.DEFAULT_STORE_THEME as unknown as StoreTheme;

export const IMG = seed.IMG as Record<string, string>;

export const POS_SCREEN_OPTIONS = seed.POS_SCREEN_OPTIONS as {
  id: ScreenId;
  label: string;
  icon: string;
}[];

export const ALL_POS_SCREENS: ScreenId[] = POS_SCREEN_OPTIONS.map((s) => s.id);

export const STAFF_ROLE_PRESETS = seed.STAFF_ROLE_PRESETS as unknown as RolePreset[];

export const INITIAL_STAFF = seed.INITIAL_STAFF as unknown as StaffMember[];

export const INITIAL_PRODUCTS = seed.INITIAL_PRODUCTS as unknown as Product[];

export const INITIAL_TABLES = seed.INITIAL_TABLES as unknown as DiningTable[];

export const INITIAL_OVEN_BATCHES = seed.INITIAL_OVEN_BATCHES as unknown as OvenBatch[];

export const INITIAL_KDS_TICKETS = seed.INITIAL_KDS_TICKETS as unknown as KdsTicket[];

export const INITIAL_CAKE_ORDERS = seed.INITIAL_CAKE_ORDERS as unknown as CakeOrder[];

export const INITIAL_STOCKS = seed.INITIAL_STOCKS as unknown as StockItem[];

export const INITIAL_RECIPES = seed.INITIAL_RECIPES as unknown as ProductionRecipe[];

export const INITIAL_WASTE_LOGS = seed.INITIAL_WASTE_LOGS as unknown as WasteLog[];

export const INITIAL_SUPPLIER_INVOICES = seed.INITIAL_SUPPLIER_INVOICES as unknown as SupplierInvoice[];

export const INITIAL_ALLERGEN_MATRIX = seed.INITIAL_ALLERGEN_MATRIX as unknown as AllergenMatrixRow[];

export const INITIAL_CLIENTS = seed.INITIAL_CLIENTS as unknown as ClientProfile[];

export const INITIAL_FISCAL_DOCS = seed.INITIAL_FISCAL_DOCS as unknown as FiscalDocument[];

export const INITIAL_IVA_RATES = seed.INITIAL_IVA_RATES as unknown as IvaTaxRate[];

export const INITIAL_CATEGORIES = seed.INITIAL_CATEGORIES as string[];

export const INITIAL_TABLE_AREAS = seed.INITIAL_TABLE_AREAS as string[];

export const INITIAL_STORE_SETTINGS = seed.INITIAL_STORE_SETTINGS as unknown as StoreSettings;
