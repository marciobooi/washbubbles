import type { ComponentType } from 'react';
import type { ScreenId } from '../types/pos';
import { POS_SCREEN_OPTIONS } from '../data/posData';
import { AnalyticsDashboardScreen } from '../screens/AnalyticsDashboardScreen';
import { BalcaoRapidoScreen } from '../screens/BalcaoRapidoScreen';
import { CaixaZReportScreen } from '../screens/CaixaZReportScreen';
import { ClientesFidelizacaoScreen } from '../screens/ClientesFidelizacaoScreen';
import { DefinicoesScreen } from '../screens/DefinicoesScreen';
import { EncomendasScreen } from '../screens/EncomendasScreen';
import { FiscalATScreen } from '../screens/FiscalATScreen';
import { FornecedoresAlergeniosScreen } from '../screens/FornecedoresAlergeniosScreen';
import { KdsFornadasScreen } from '../screens/KdsFornadasScreen';
import { LoginPinScreen } from '../screens/LoginPinScreen';
import { MesasSalaoScreen } from '../screens/MesasSalaoScreen';
import { NovaEncomendaScreen } from '../screens/NovaEncomendaScreen';
import { PedidoMesaScreen } from '../screens/PedidoMesaScreen';
import { ProducaoFichasScreen } from '../screens/ProducaoFichasScreen';
import { QuebrasSobrasScreen } from '../screens/QuebrasSobrasScreen';
import { StocksScreen } from '../screens/StocksScreen';

export interface ScreenDefinition {
  id: ScreenId;
  label: string;
  icon: string;
  component: ComponentType;
  /** Screen ids that should highlight this entry in the nav (e.g. sub-screens). */
  activeFor: ScreenId[];
}

/**
 * Single source of truth for every screen: its component, nav label/icon and
 * which screen ids count as "active" for the nav entry.
 *
 * App renders from this map instead of a switch; NavDrawer builds its items
 * from it instead of keeping a parallel list.
 */
export const SCREEN_REGISTRY: Record<ScreenId, ScreenDefinition> = {
  login: {
    id: 'login',
    label: 'Entrar',
    icon: 'lock',
    component: LoginPinScreen,
    activeFor: ['login'],
  },
  mesas: {
    id: 'mesas',
    label: 'Mesas e Salão',
    icon: 'table_restaurant',
    component: MesasSalaoScreen,
    activeFor: ['mesas'],
  },
  balcao: {
    id: 'balcao',
    label: 'Balcão Rápido',
    icon: 'storefront',
    component: BalcaoRapidoScreen,
    activeFor: ['balcao'],
  },
  pedido: {
    id: 'pedido',
    label: 'Pedido da Mesa',
    icon: 'point_of_sale',
    component: PedidoMesaScreen,
    activeFor: ['pedido'],
  },
  kds: {
    id: 'kds',
    label: 'Cozinha / Forno',
    icon: 'soup_kitchen',
    component: KdsFornadasScreen,
    activeFor: ['kds'],
  },
  encomendas: {
    id: 'encomendas',
    label: 'Encomendas',
    icon: 'cake',
    component: EncomendasScreen,
    activeFor: ['encomendas', 'nova-encomenda'],
  },
  'nova-encomenda': {
    id: 'nova-encomenda',
    label: 'Nova Encomenda',
    icon: 'add_circle',
    component: NovaEncomendaScreen,
    activeFor: ['nova-encomenda'],
  },
  stocks: {
    id: 'stocks',
    label: 'Stocks',
    icon: 'inventory_2',
    component: StocksScreen,
    activeFor: ['stocks'],
  },
  producao: {
    id: 'producao',
    label: 'Produção & Fichas',
    icon: 'bakery_dining',
    component: ProducaoFichasScreen,
    activeFor: ['producao'],
  },
  quebras: {
    id: 'quebras',
    label: 'Quebras & Sobras',
    icon: 'delete_sweep',
    component: QuebrasSobrasScreen,
    activeFor: ['quebras'],
  },
  fornecedores: {
    id: 'fornecedores',
    label: 'Fornecedores & Alergénios',
    icon: 'local_shipping',
    component: FornecedoresAlergeniosScreen,
    activeFor: ['fornecedores'],
  },
  analytics: {
    id: 'analytics',
    label: 'Analytics',
    icon: 'monitoring',
    component: AnalyticsDashboardScreen,
    activeFor: ['analytics'],
  },
  clientes: {
    id: 'clientes',
    label: 'Clientes',
    icon: 'group',
    component: ClientesFidelizacaoScreen,
    activeFor: ['clientes'],
  },
  zreport: {
    id: 'zreport',
    label: 'Caixa & Z-Report',
    icon: 'account_balance_wallet',
    component: CaixaZReportScreen,
    activeFor: ['zreport'],
  },
  fiscal: {
    id: 'fiscal',
    label: 'Fiscal AT',
    icon: 'receipt_long',
    component: FiscalATScreen,
    activeFor: ['fiscal'],
  },
  definicoes: {
    id: 'definicoes',
    label: 'Definições',
    icon: 'settings',
    component: DefinicoesScreen,
    activeFor: ['definicoes'],
  },
};

/** Drawer items, in the order defined by POS_SCREEN_OPTIONS. */
export const NAV_SCREENS: ScreenDefinition[] = POS_SCREEN_OPTIONS.map(
  (option) => SCREEN_REGISTRY[option.id]
);

export const isScreenActiveFor = (entry: ScreenDefinition, screen: ScreenId): boolean =>
  entry.activeFor.includes(screen);
