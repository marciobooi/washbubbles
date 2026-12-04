import React, { useEffect, useState } from 'react';
import { formatEUR, round2, usePOS } from '../context/POSContext';
import {
  ALL_POS_SCREENS,
  IMG,
  POS_SCREEN_OPTIONS,
  STAFF_ROLE_PRESETS,
} from '../data/posData';
import { IvaRate, ProductCategory, ScreenId, StoreTheme, TableArea } from '../types/pos';
import { Button } from '../components/ui/Button';
import { Card } from '../components/ui/Card';
import { Chip } from '../components/ui/Chip';
import { Input } from '../components/ui/Input';
import { ScreenHeader } from '../components/ScreenHeader';

type SetupTab = 'Layout' | 'Artigo' | 'Mesa' | 'IVA' | 'Equipa';

const THEME_PRESETS: {
  name: string;
  primaryColor: string;
  canvasColor: string;
  railStyle: StoreTheme['railStyle'];
}[] = [
  { name: 'Teal Clássico', primaryColor: '#00a6b4', canvasColor: '#eef2f6', railStyle: 'brand' },
  { name: 'Café Espresso', primaryColor: '#8b4513', canvasColor: '#f7f3ee', railStyle: 'dark' },
  { name: 'Padaria Dourada', primaryColor: '#d97706', canvasColor: '#faf6ef', railStyle: 'brand' },
  { name: 'Azul Atlântico', primaryColor: '#2563eb', canvasColor: '#eff4fb', railStyle: 'brand' },
  { name: 'Verde Orgânico', primaryColor: '#059669', canvasColor: '#eef6f2', railStyle: 'brand' },
  { name: 'Framboesa Doce', primaryColor: '#e11d48', canvasColor: '#fdf2f4', railStyle: 'dark' },
];

const CANVAS_SWATCHES = [
  { label: 'Cinza Gelo', hex: '#eef2f6' },
  { label: 'Cinza Pedra', hex: '#cbd5e1' },
  { label: 'Creme Padaria', hex: '#f3e7d3' },
  { label: 'Areia Quente', hex: '#e7d5b8' },
  { label: 'Menta Suave', hex: '#cceee0' },
  { label: 'Azul Céu', hex: '#dbeafe' },
  { label: 'Lavanda', hex: '#e9e2ff' },
  { label: 'Rosa Pastel', hex: '#fce1ec' },
  { label: 'Ardósia Escura', hex: '#1e293b' },
  { label: 'Noite Profunda', hex: '#0f172a' },
  { label: 'Café Torrado', hex: '#2c1e16' },
  { label: 'Verde Floresta', hex: '#122c26' },
];

const BRAND_ICONS = [
  'bakery_dining',
  'coffee',
  'cake',
  'storefront',
  'restaurant',
  'local_cafe',
  'lunch_dining',
  'local_pizza',
];

const MODAL_TABS: { id: SetupTab; label: string; icon: string }[] = [
  { id: 'Layout', label: 'Layout & Logo', icon: 'palette' },
  { id: 'Artigo', label: 'Artigos & Categorias', icon: 'bakery_dining' },
  { id: 'Mesa', label: 'Mesas & Salas', icon: 'table_restaurant' },
  { id: 'IVA', label: 'IVA, AT & Impressoras', icon: 'receipt_long' },
  { id: 'Equipa', label: 'Equipa & Permissões', icon: 'badge' },
];

export const DefinicoesScreen: React.FC = () => {
  const {
    tables,
    products,
    staff,
    currentOperator,
    hasScreenAccess,
    storeSettings,
    updateStoreSettings,
    updateStoreTheme,
    resetStoreTheme,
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
    setActiveScreen,
    showToast,
  } = usePOS();

  const [modalTab, setModalTab] = useState<SetupTab | null>(null);
  const [search, setSearch] = useState('');
  const [logoUrlInput, setLogoUrlInput] = useState(
    storeSettings.logoDataUrl?.startsWith('http') ? storeSettings.logoDataUrl : ''
  );
  const [bgUrlInput, setBgUrlInput] = useState(
    storeSettings.theme.canvasImageUrl?.startsWith('http') ? storeSettings.theme.canvasImageUrl : ''
  );

  // Artigo Form
  const [prodName, setProdName] = useState('');
  const [prodCat, setProdCat] = useState<ProductCategory>(
    storeSettings.categories[0] || 'Pastelaria'
  );
  const [prodUnit, setProdUnit] = useState<'un' | 'kg' | 'dose' | 'menu'>('un');
  const [prodBasePrice, setProdBasePrice] = useState('1.50');
  const [prodIva, setProdIva] = useState<IvaRate>(storeSettings.ivaRates[0]?.rate ?? 13);
  const [prodImage, setProdImage] = useState<string>('');
  const [prodKitchen, setProdKitchen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [prodSearch, setProdSearch] = useState('');
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editProdName, setEditProdName] = useState('');
  const [editProdCat, setEditProdCat] = useState('');
  const [editProdPrice, setEditProdPrice] = useState('');
  const [editProdIva, setEditProdIva] = useState<number>(13);
  const [editProdImage, setEditProdImage] = useState<string>('');

  // Mesa Form
  const [tableCode, setTableCode] = useState(`M-${tables.length + 1}`);
  const [tableArea, setTableArea] = useState<TableArea>(
    storeSettings.tableAreas[0] || 'Salão Principal'
  );
  const [tableSeats, setTableSeats] = useState('4');
  const [newAreaName, setNewAreaName] = useState('');
  const [editingTableId, setEditingTableId] = useState<string | null>(null);
  const [editTableCode, setEditTableCode] = useState('');
  const [editTableArea, setEditTableArea] = useState('');
  const [editTableSeats, setEditTableSeats] = useState('4');

  // Store/IVA Form
  const [storeName, setStoreName] = useState(storeSettings.name);
  const [storeNif, setStoreNif] = useState(storeSettings.nif);
  const [storeAddress, setStoreAddress] = useState(storeSettings.address);
  const [storePhone, setStorePhone] = useState(storeSettings.phone);
  const [storeSeries, setStoreSeries] = useState(storeSettings.atSeries);
  const [printerBalcao, setPrinterBalcao] = useState(storeSettings.printerBalcao);
  const [printerCozinha, setPrinterCozinha] = useState(storeSettings.printerCozinha);
  const [autoPrint, setAutoPrint] = useState(storeSettings.autoPrintReceipt);
  const [autoAt, setAutoAt] = useState(storeSettings.autoSendAtWebservice);

  // Dynamic IVA Rates Form
  const [newIvaName, setNewIvaName] = useState('');
  const [newIvaRate, setNewIvaRate] = useState('');
  const [newIvaCode, setNewIvaCode] = useState('');
  const [editingIvaId, setEditingIvaId] = useState<string | null>(null);
  const [editIvaName, setEditIvaName] = useState('');
  const [editIvaRate, setEditIvaRate] = useState('');
  const [editIvaCode, setEditIvaCode] = useState('');

  // Staff Form
  const defaultNewPreset = STAFF_ROLE_PRESETS[4]; // Atendimento Balcão
  const [staffName, setStaffName] = useState('');
  const [staffRolePresetId, setStaffRolePresetId] = useState<string>(defaultNewPreset.id);
  const [staffRole, setStaffRole] = useState(defaultNewPreset.label);
  const [staffPin, setStaffPin] = useState('');
  const [staffDefaultScreen, setStaffDefaultScreen] = useState<ScreenId>(
    defaultNewPreset.defaultScreen
  );
  const [staffAllowedScreens, setStaffAllowedScreens] = useState<ScreenId[]>(
    defaultNewPreset.allowedScreens
  );
  const [editingStaffId, setEditingStaffId] = useState<string | null>(null);
  const [editStaffName, setEditStaffName] = useState('');
  const [editStaffRolePresetId, setEditStaffRolePresetId] = useState<string>('custom');
  const [editStaffRole, setEditStaffRole] = useState('');
  const [editStaffPin, setEditStaffPin] = useState('');
  const [editStaffDefaultScreen, setEditStaffDefaultScreen] = useState<ScreenId>('mesas');
  const [editStaffAllowedScreens, setEditStaffAllowedScreens] = useState<ScreenId[]>([]);
  const [confirmDeleteStaffId, setConfirmDeleteStaffId] = useState<string | null>(null);

  useEffect(() => {
    if (!modalTab) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalTab(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [modalTab]);

  const selectedIvaForForm = storeSettings.ivaRates.some((r) => r.rate === prodIva)
    ? prodIva
    : storeSettings.ivaRates[0]?.rate ?? 0;
  const selectedCatForForm = storeSettings.categories.includes(prodCat)
    ? prodCat
    : storeSettings.categories[0] || '';
  const selectedAreaForForm = storeSettings.tableAreas.includes(tableArea)
    ? tableArea
    : storeSettings.tableAreas[0] || '';

  const baseVal = parseFloat(prodBasePrice.replace(',', '.')) || 0;
  const pvpCalculated = round2(baseVal * (1 + selectedIvaForForm / 100));

  const handleImageFileRead = (
    e: React.ChangeEvent<HTMLInputElement>,
    onLoaded: (dataUrl: string, fileName: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      showToast('Imagem demasiado grande', 'Escolha uma imagem até 2 MB', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        onLoaded(reader.result, file.name);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    handleImageFileRead(e, (dataUrl, fileName) => {
      setLogoUrlInput('');
      updateStoreSettings({ logoDataUrl: dataUrl }, true);
      showToast('Logo da loja carregado!', fileName, 'success');
    });
  };

  const handleApplyLogoUrl = () => {
    const clean = logoUrlInput.trim();
    if (!clean) return;
    updateStoreSettings({ logoDataUrl: clean }, true);
    showToast('Logo aplicado por URL', undefined, 'success');
  };

  const cards: {
    title: string;
    desc: string;
    icon: string;
    actionLabel: string;
    featured?: boolean;
    onClick: () => void;
  }[] = [
    {
      title: 'Layout, Cores & Logo da Loja',
      desc: 'Personalize cores, fundo, cantos, barra lateral e o logo da sua loja',
      icon: 'palette',
      actionLabel: 'Personalizar Aparência',
      featured: true,
      onClick: () => setModalTab('Layout'),
    },
    {
      title: 'Criar & Gerir Mesas',
      desc: `${tables.length} mesas ativas distribuídas por ${storeSettings.tableAreas.length} salas`,
      icon: 'table_restaurant',
      actionLabel: 'Gerir Mesas',
      onClick: () => setModalTab('Mesa'),
    },
    {
      title: 'Gestão de Salas / Áreas',
      desc: storeSettings.tableAreas.join(', '),
      icon: 'deck',
      actionLabel: 'Gerir Salas',
      onClick: () => setModalTab('Mesa'),
    },
    {
      title: 'Criar & Editar Artigos',
      desc: `${products.length} artigos na carta c/ cálculo dinâmico de IVA`,
      icon: 'bakery_dining',
      actionLabel: 'Gerir Artigos',
      onClick: () => setModalTab('Artigo'),
    },
    {
      title: 'Categorias & Famílias',
      desc: `${storeSettings.categories.length} categorias: ${storeSettings.categories.slice(0, 4).join(', ')}...`,
      icon: 'category',
      actionLabel: 'Gerir Categorias',
      onClick: () => setModalTab('Artigo'),
    },
    {
      title: 'Taxas de IVA & Faturação AT',
      desc: `Taxas: ${storeSettings.ivaRates.map((r) => `${r.rate}%`).join(' / ')} • ${storeSettings.atSeries}`,
      icon: 'receipt_long',
      actionLabel: 'Configurar IVA & AT',
      onClick: () => setModalTab('IVA'),
    },
    {
      title: 'Equipa, Roles & PINs',
      desc: `${staff.length} operadores com cargos e vistas configuráveis`,
      icon: 'badge',
      actionLabel: 'Gerir Equipa',
      onClick: () => setModalTab('Equipa'),
    },
    {
      title: 'Impressoras & Balcão',
      desc: storeSettings.printerBalcao,
      icon: 'print',
      actionLabel: 'Configurar / Testar',
      onClick: () => {
        setModalTab('IVA');
        showToast(
          'Teste de Impressora Térmica OK',
          `${storeSettings.printerBalcao} • Papel 80mm pronto`,
          'info'
        );
      },
    },
  ];

  const visibleCards = cards.filter(
    (c) =>
      !search.trim() ||
      c.title.toLowerCase().includes(search.toLowerCase()) ||
      c.desc.toLowerCase().includes(search.toLowerCase())
  );

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prodName.trim() || pvpCalculated <= 0) return;
    addCatalogProduct({
      name: prodName.trim(),
      subtitle: `${selectedCatForForm} artesanal`,
      category: selectedCatForForm,
      price: pvpCalculated,
      ivaRate: selectedIvaForForm,
      unit: prodUnit,
      image: prodImage.trim() || IMG.pastelNata,
      icon: 'bakery_dining',
      sendToKitchen: prodKitchen,
    });
    setProdName('');
    setProdImage('');
  };

  const handleCreateTable = (e: React.FormEvent) => {
    e.preventDefault();
    if (!tableCode.trim()) return;
    addTable(tableCode.trim(), selectedAreaForForm, Number(tableSeats) || 4);
    setTableCode(`M-${tables.length + 2}`);
  };

  const handleSaveStore = (e: React.FormEvent) => {
    e.preventDefault();
    updateStoreSettings({
      name: storeName,
      nif: storeNif,
      address: storeAddress,
      phone: storePhone,
      atSeries: storeSeries,
      printerBalcao,
      printerCozinha,
      autoPrintReceipt: autoPrint,
      autoSendAtWebservice: autoAt,
    });
  };

  const handleAddIvaRate = (e: React.FormEvent) => {
    e.preventDefault();
    const rateNum = parseFloat(newIvaRate.replace(',', '.'));
    const ok = addIvaRate({
      name: newIvaName,
      rate: rateNum,
      code: newIvaCode || 'IVA',
    });
    if (ok) {
      setNewIvaName('');
      setNewIvaRate('');
      setNewIvaCode('');
    }
  };

  const handleSaveEditIva = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const rateNum = parseFloat(editIvaRate.replace(',', '.'));
    const ok = updateIvaRate(id, {
      name: editIvaName,
      rate: rateNum,
      code: editIvaCode,
    });
    if (ok) setEditingIvaId(null);
  };

  const toggleScreenInList = (
    screen: ScreenId,
    current: ScreenId[],
    setter: React.Dispatch<React.SetStateAction<ScreenId[]>>,
    currentDefault: ScreenId,
    setDefault: React.Dispatch<React.SetStateAction<ScreenId>>
  ) => {
    const exists = current.includes(screen);
    if (exists && current.length <= 1) {
      showToast('Mínimo 1 vista', 'O operador precisa de acesso a pelo menos uma vista', 'warning');
      return;
    }
    const next = exists ? current.filter((s) => s !== screen) : [...current, screen];
    setter(next);
    if (!next.includes(currentDefault)) {
      setDefault(next[0]);
    }
  };

  const handleSelectNewRolePreset = (presetId: string) => {
    setStaffRolePresetId(presetId);
    if (presetId === 'custom') return;
    const found = STAFF_ROLE_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setStaffRole(found.label);
      setStaffAllowedScreens(found.allowedScreens);
      setStaffDefaultScreen(found.defaultScreen);
    }
  };

  const handleSelectEditRolePreset = (presetId: string) => {
    setEditStaffRolePresetId(presetId);
    if (presetId === 'custom') return;
    const found = STAFF_ROLE_PRESETS.find((p) => p.id === presetId);
    if (found) {
      setEditStaffRole(found.label);
      setEditStaffAllowedScreens(found.allowedScreens);
      setEditStaffDefaultScreen(found.defaultScreen);
    }
  };

  const handleAddStaff = (e: React.FormEvent) => {
    e.preventDefault();
    if (!staffName.trim()) return;
    const parts = staffName.trim().split(/\s+/);
    const initials = (parts[0][0] + (parts[1]?.[0] || parts[0][1] || '')).toUpperCase();
    const ok = addStaffMember({
      name: staffName.trim(),
      initials,
      role: staffRole.trim() || 'Atendimento Balcão',
      avatarBg: 'bg-brand-700',
      pin: staffPin,
      defaultScreen: staffAllowedScreens.includes(staffDefaultScreen)
        ? staffDefaultScreen
        : staffAllowedScreens[0] || 'mesas',
      allowedScreens: staffAllowedScreens,
      active: true,
    });
    if (ok) {
      setStaffName('');
      setStaffPin('');
      handleSelectNewRolePreset(defaultNewPreset.id);
    }
  };

  const startEditStaff = (member: (typeof staff)[number]) => {
    setConfirmDeleteStaffId(null);
    setEditingStaffId(member.id);
    setEditStaffName(member.name);
    setEditStaffRole(member.role);
    const matchedPreset = STAFF_ROLE_PRESETS.find((p) => p.label === member.role);
    setEditStaffRolePresetId(matchedPreset ? matchedPreset.id : 'custom');
    setEditStaffPin('');
    const memberScreens =
      member.allowedScreens && member.allowedScreens.length > 0
        ? member.allowedScreens
        : ALL_POS_SCREENS;
    setEditStaffAllowedScreens(memberScreens);
    setEditStaffDefaultScreen(
      memberScreens.includes(member.defaultScreen) ? member.defaultScreen : memberScreens[0]
    );
  };

  const handleSaveEditStaff = (e: React.FormEvent, id: string) => {
    e.preventDefault();
    const ok = updateStaffMember(id, {
      name: editStaffName,
      role: editStaffRole.trim() || 'Atendimento Balcão',
      defaultScreen: editStaffAllowedScreens.includes(editStaffDefaultScreen)
        ? editStaffDefaultScreen
        : editStaffAllowedScreens[0] || 'mesas',
      allowedScreens: editStaffAllowedScreens,
      ...(editStaffPin.trim() ? { pin: editStaffPin } : {}),
    });
    if (ok) {
      setEditingStaffId(null);
      setEditStaffPin('');
    }
  };

  const allQuickModuleLinks: { id: ScreenId; label: string }[] = [
    { id: 'kds', label: 'KDS & Forno' },
    { id: 'stocks', label: 'Stocks' },
    { id: 'producao', label: 'Fichas Técnicas' },
    { id: 'quebras', label: 'Quebras' },
    { id: 'fornecedores', label: 'Fornecedores' },
    { id: 'clientes', label: 'Clientes' },
    { id: 'zreport', label: 'Caixa / Z-Report' },
    { id: 'fiscal', label: 'Fiscal AT' },
  ];
  const quickModuleLinks = allQuickModuleLinks.filter((m) => hasScreenAccess(m.id));

  return (
    <div className="flex-1 flex flex-col gap-3 min-w-0 h-full overflow-hidden">
      {/* Top Header & Quick Modal Launchers */}
      <ScreenHeader
        title="Definições — Layout, Artigos & Loja"
        subtitle="Personalize a identidade visual da sua loja, mesas, artigos, IVA e equipa"
        search={{
          value: search,
          onChange: setSearch,
          placeholder: 'Filtrar definições...',
          className: 'w-44 sm:w-52',
        }}
        actions={
          <div className="flex flex-wrap items-center gap-1.5 bg-slate-100/80 p-1 rounded-[var(--radius-pos)] border border-slate-200/80">
            {MODAL_TABS.map((t) => (
              <Chip
                key={t.id}
                type="button"
                size="sm"
                active={modalTab === t.id}
                onClick={() => setModalTab(t.id)}
              >
                <span className="material-symbols-outlined text-[15px]">{t.icon}</span>
                <span>{t.id}</span>
              </Chip>
            ))}
          </div>
        }
      />

      {/* Full-Width Dashboard Cards */}
      <div className="flex-1 overflow-y-auto custom-scrollbar pr-1 space-y-4 pb-2">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
          {visibleCards.map((c) => (
            <Card
              key={c.title}
              onClick={c.onClick}
              className={`transition-all cursor-pointer flex flex-col justify-between min-h-[152px] ${
                c.featured
                  ? 'border-brand-400 ring-1 ring-brand-400/25'
                  : 'border-slate-200/80 hover:border-brand-400'
              }`}
            >
              <div>
                <div className="w-10 h-10 rounded-[var(--radius-pos)] bg-brand-50 text-brand-700 flex items-center justify-center mb-3">
                  <span className="material-symbols-outlined text-[20px]">{c.icon}</span>
                </div>
                <h3 className="text-sm font-bold text-slate-900">{c.title}</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">{c.desc}</p>
              </div>
              <span className="mt-4 text-xs font-bold text-brand-700 flex items-center gap-1">
                {c.actionLabel}
                <span className="material-symbols-outlined text-[14px]">arrow_forward</span>
              </span>
            </Card>
          ))}
        </div>

        <Card hover={false}>
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
            Atalhos Diretos aos Módulos do POS
          </h3>
          <div className="flex flex-wrap gap-2">
            {quickModuleLinks.map((m) => (
              <Chip
                key={m.id}
                type="button"
                size="sm"
                onClick={() => setActiveScreen(m.id)}
              >
                {m.label}
              </Chip>
            ))}
          </div>
        </Card>
      </div>

      {/* Spacious Configuration Modal */}
      {modalTab && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-5"
          onClick={() => setModalTab(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Configurações do POS"
            onClick={(e) => e.stopPropagation()}
            className="glass-panel w-full max-w-5xl max-h-[92vh] rounded-[var(--radius-pos-lg)] shadow-2xl border border-slate-200/60 flex flex-col overflow-hidden"
          >
            {/* Modal Top Bar & Tabs */}
            <div className="px-4 sm:px-6 py-3 border-b border-slate-200/60 bg-white/60 flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5">
                {MODAL_TABS.map((t) => (
                  <Chip
                    key={t.id}
                    type="button"
                    active={modalTab === t.id}
                    onClick={() => setModalTab(t.id)}
                    className="whitespace-nowrap gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[16px]">{t.icon}</span>
                    <span>{t.label}</span>
                  </Chip>
                ))}
              </div>

              <Button
                type="button"
                variant="secondary"
                size="sm"
                icon="close"
                onClick={() => setModalTab(null)}
                title="Fechar (Esc)"
                className="w-9 h-9 shrink-0"
              />
            </div>

            {/* Modal Body */}
            <div className="flex-1 overflow-y-auto custom-scrollbar p-4 sm:p-6">
              {modalTab === 'Layout' && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h2 className="text-h2 text-base font-bold text-slate-900">
                        Identidade & Layout da Loja
                      </h2>
                      <p className="text-xs text-slate-500">
                        Todas as alterações são aplicadas ao vivo no terminal POS
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        onClick={resetStoreTheme}
                      >
                        Restaurar Padrão
                      </Button>
                      <Button
                        type="button"
                        variant="primary"
                        size="sm"
                        onClick={() => {
                          showToast(
                            'Identidade Visual Guardada',
                            `Tema aplicado para ${storeSettings.name}`,
                            'success'
                          );
                          setModalTab(null);
                        }}
                      >
                        Guardar & Fechar
                      </Button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
                    {/* Left Column: Logo, Name, Brand Icon & Theme Presets */}
                    <div className="space-y-4">
                      <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-4">
                        <div className="flex items-center gap-3.5">
                          <div className="w-14 h-14 rounded-[var(--radius-pos-lg)] bg-brand-700 text-white flex items-center justify-center shrink-0 overflow-hidden shadow-xs">
                            {storeSettings.logoDataUrl ? (
                              <img
                                src={storeSettings.logoDataUrl}
                                alt={storeSettings.name}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="material-symbols-outlined text-[28px]">
                                {storeSettings.brandIcon || 'bakery_dining'}
                              </span>
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-bold text-slate-900 truncate">
                              {storeSettings.name}
                            </p>
                            <p className="text-xs text-slate-500 truncate">{storeSettings.tagline}</p>
                          </div>
                        </div>

                        <div className="space-y-2.5">
                          <div className="flex flex-wrap gap-2">
                            <label className="flex-1 py-2.5 px-3 rounded-[var(--radius-pos)] bg-brand-700 hover:bg-brand-800 text-white text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer whitespace-nowrap">
                              <input
                                type="file"
                                accept="image/*"
                                onChange={handleLogoUpload}
                                className="sr-only"
                              />
                              <span className="material-symbols-outlined text-[16px]">upload_file</span>
                              Carregar Foto / Ficheiro
                            </label>
                            {storeSettings.logoDataUrl && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setLogoUrlInput('');
                                  updateStoreSettings({ logoDataUrl: undefined }, true);
                                }}
                                className="text-rose-600 border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                              >
                                Remover Logo
                              </Button>
                            )}
                          </div>

                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-1">
                              Ou colar URL / link da imagem do logo
                            </label>
                            <div className="flex gap-1.5">
                              <input
                                type="url"
                                value={logoUrlInput}
                                onChange={(e) => setLogoUrlInput(e.target.value)}
                                placeholder="https://exemplo.com/logo.png"
                                className="flex-1 min-w-0 px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs text-slate-800 focus:outline-none focus:border-brand-500"
                              />
                              <button
                                type="button"
                                onClick={handleApplyLogoUrl}
                                className="px-3.5 py-2 rounded-[var(--radius-pos)] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0 touch-target touch-press focus-pos-ring"
                              >
                                Usar URL
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-1">
                              Nome Visível da Loja
                            </label>
                            <Input
                              type="text"
                              value={storeSettings.name}
                              onChange={(e) => {
                                setStoreName(e.target.value);
                                updateStoreSettings({ name: e.target.value }, true);
                              }}
                              className="text-xs font-semibold"
                            />
                          </div>
                          <div>
                            <label className="text-[11px] font-bold text-slate-600 block mb-1">
                              Subtítulo / Loja / Terminal
                            </label>
                            <Input
                              type="text"
                              value={storeSettings.tagline}
                              onChange={(e) => updateStoreSettings({ tagline: e.target.value }, true)}
                              placeholder="Ex: Loja Chiado • Terminal 01"
                              className="text-xs"
                            />
                          </div>
                        </div>

                        <div>
                          <span className="text-[11px] font-bold text-slate-600 block mb-1.5">
                            Ícone da Marca (se não usar imagem)
                          </span>
                          <div className="grid grid-cols-8 gap-1.5">
                            {BRAND_ICONS.map((ic) => (
                              <button
                                key={ic}
                                type="button"
                                onClick={() =>
                                  updateStoreSettings({ brandIcon: ic, logoDataUrl: undefined }, true)
                                }
                                className={`h-9 rounded-[var(--radius-pos)] flex items-center justify-center border cursor-pointer ${
                                  !storeSettings.logoDataUrl && storeSettings.brandIcon === ic
                                    ? 'bg-brand-700 text-white border-brand-600'
                                    : 'bg-white text-slate-600 border-slate-200/80 hover:bg-slate-100'
                                }`}
                              >
                                <span className="material-symbols-outlined text-[18px]">{ic}</span>
                              </button>
                            ))}
                          </div>
                        </div>
                      </div>

                      <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3">
                        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500 block">
                          Paletas Prontas (1 Clique)
                        </span>
                        <div className="grid grid-cols-2 gap-2">
                          {THEME_PRESETS.map((p) => {
                            const active =
                              storeSettings.theme.primaryColor.toLowerCase() ===
                              p.primaryColor.toLowerCase();
                            return (
                              <button
                                key={p.name}
                                type="button"
                                onClick={() =>
                                  updateStoreTheme({
                                    primaryColor: p.primaryColor,
                                    canvasColor: p.canvasColor,
                                    canvasImageUrl: undefined,
                                    railStyle: p.railStyle,
                                  })
                                }
                                className={`p-2.5 rounded-[var(--radius-pos)] border text-left flex items-center gap-2.5 cursor-pointer transition-all ${
                                  active
                                    ? 'border-brand-600 bg-brand-50/70 ring-1 ring-brand-500/30'
                                    : 'border-slate-200/80 bg-white hover:bg-slate-100/60'
                                }`}
                              >
                                <span
                                  className="w-5 h-5 rounded-full shrink-0 border border-black/10"
                                  style={{ backgroundColor: p.primaryColor }}
                                />
                                <span className="text-xs font-bold text-slate-800 truncate">
                                  {p.name}
                                </span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Right Column: Colors, Backgrounds, Rail & Corners */}
                    <div className="space-y-4">
                      <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3">
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80">
                            <label className="text-[11px] font-bold text-slate-600 block mb-1.5">
                              Cor Principal
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={storeSettings.theme.primaryColor}
                                onChange={(e) => updateStoreTheme({ primaryColor: e.target.value })}
                                className="w-8 h-8 rounded-[var(--radius-pos)] border border-slate-200/80 cursor-pointer bg-transparent p-0"
                              />
                              <span className="text-xs font-mono font-bold text-slate-700 uppercase">
                                {storeSettings.theme.primaryColor}
                              </span>
                            </div>
                          </div>

                          <div className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80">
                            <label className="text-[11px] font-bold text-slate-600 block mb-1.5">
                              Fundo (Canvas)
                            </label>
                            <div className="flex items-center gap-2">
                              <input
                                type="color"
                                value={storeSettings.theme.canvasColor}
                                onChange={(e) =>
                                  updateStoreTheme({
                                    canvasColor: e.target.value,
                                    canvasImageUrl: undefined,
                                  })
                                }
                                className="w-8 h-8 rounded-[var(--radius-pos)] border border-slate-200/80 cursor-pointer bg-transparent p-0"
                              />
                              <span className="text-xs font-mono font-bold text-slate-700 uppercase">
                                {storeSettings.theme.canvasColor}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="space-y-2.5 pt-1">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-slate-600">
                              Fundos rápidos ({CANVAS_SWATCHES.length})
                            </span>
                            <span className="text-[11px] font-semibold text-slate-500">
                              {storeSettings.theme.canvasImageUrl
                                ? 'Imagem personalizada'
                                : CANVAS_SWATCHES.find(
                                    (s) =>
                                      s.hex === storeSettings.theme.canvasColor.toLowerCase()
                                  )?.label || storeSettings.theme.canvasColor.toUpperCase()}
                            </span>
                          </div>
                          <div className="grid grid-cols-6 gap-2">
                            {CANVAS_SWATCHES.map((sw) => {
                              const active =
                                !storeSettings.theme.canvasImageUrl &&
                                storeSettings.theme.canvasColor.toLowerCase() === sw.hex;
                              return (
                                <button
                                  key={sw.hex}
                                  type="button"
                                  title={sw.label}
                                  onClick={() =>
                                    updateStoreTheme({
                                      canvasColor: sw.hex,
                                      canvasImageUrl: undefined,
                                    })
                                  }
                                  className={`h-8 rounded-[var(--radius-pos)] border cursor-pointer flex items-center justify-center transition-all ${
                                    active
                                      ? 'ring-2 ring-brand-600 ring-offset-1 border-white scale-105'
                                      : 'border-slate-300/90 hover:scale-105'
                                  }`}
                                  style={{ backgroundColor: sw.hex }}
                                >
                                  {active && (
                                    <span className="material-symbols-outlined text-[15px] text-brand-600 bg-white/90 rounded-full p-0.5">
                                      check
                                    </span>
                                  )}
                                </button>
                              );
                            })}
                          </div>

                          {/* Custom Wallpaper / Photo Background */}
                          <div className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 space-y-2">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[11px] font-bold text-slate-600">
                                Imagem / Foto de Fundo (opcional)
                              </span>
                              <div className="flex items-center gap-1.5">
                                <label className="px-2.5 py-1 rounded-lg bg-white/60 border border-slate-200/80 hover:border-brand-400 text-[11px] font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1">
                                  <input
                                    type="file"
                                    accept="image/*"
                                    onChange={(e) =>
                                      handleImageFileRead(e, (dataUrl, fileName) => {
                                        setBgUrlInput('');
                                        updateStoreTheme({ canvasImageUrl: dataUrl });
                                        showToast('Fundo aplicado!', fileName, 'success');
                                      })
                                    }
                                    className="sr-only"
                                  />
                                  <span className="material-symbols-outlined text-[14px]">
                                    wallpaper
                                  </span>
                                  Carregar Fundo
                                </label>
                                {storeSettings.theme.canvasImageUrl && (
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBgUrlInput('');
                                      updateStoreTheme({ canvasImageUrl: undefined });
                                    }}
                                    className="px-2 py-1 rounded-lg bg-rose-50 text-rose-600 text-[11px] font-bold cursor-pointer touch-press focus-pos-ring"
                                  >
                                    Limpar
                                  </button>
                                )}
                              </div>
                            </div>
                            <div className="flex gap-1.5">
                              <input
                                type="url"
                                value={bgUrlInput}
                                onChange={(e) => setBgUrlInput(e.target.value)}
                                placeholder="Ou cole URL de imagem de fundo..."
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs"
                              />
                              <button
                                type="button"
                                onClick={() => {
                                  const clean = bgUrlInput.trim();
                                  if (!clean) return;
                                  updateStoreTheme({ canvasImageUrl: clean });
                                  showToast('Imagem de fundo aplicada!', undefined, 'success');
                                }}
                                className="px-3 py-1.5 rounded-[var(--radius-pos)] bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-bold cursor-pointer shrink-0 touch-press focus-pos-ring"
                              >
                                Aplicar
                              </button>
                            </div>
                          </div>
                        </div>

                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80">
                            <span className="text-[11px] font-bold text-slate-600 block mb-1.5">
                              Barra Lateral
                            </span>
                            <div className="grid grid-cols-3 gap-1">
                              {[
                                { id: 'brand' as const, label: 'Loja' },
                                { id: 'dark' as const, label: 'Escura' },
                                { id: 'light' as const, label: 'Clara' },
                              ].map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => updateStoreTheme({ railStyle: opt.id })}
                                  className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                    storeSettings.theme.railStyle === opt.id
                                      ? 'bg-brand-700 text-white border-brand-600'
                                      : 'bg-white/60 text-slate-600 border-slate-200/80 hover:bg-slate-100'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>

                          <div className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80">
                            <span className="text-[11px] font-bold text-slate-600 block mb-1.5">
                              Cantos dos Cartões
                            </span>
                            <div className="grid grid-cols-3 gap-1">
                              {[
                                { id: 'rounded' as const, label: 'Suave' },
                                { id: 'medium' as const, label: 'Médio' },
                                { id: 'sharp' as const, label: 'Reto' },
                              ].map((opt) => (
                                <button
                                  key={opt.id}
                                  type="button"
                                  onClick={() => updateStoreTheme({ cornerStyle: opt.id })}
                                  className={`py-1.5 rounded-lg text-[11px] font-bold border cursor-pointer ${
                                    storeSettings.theme.cornerStyle === opt.id
                                      ? 'bg-slate-900 text-white border-slate-900'
                                      : 'bg-white/60 text-slate-600 border-slate-200/80 hover:bg-slate-100'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'Artigo' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left: Create Article & Categories */}
                  <div className="space-y-5">
                    <form
                      onSubmit={handleCreateProduct}
                      className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3"
                    >
                      <h3 className="text-sm font-bold text-slate-900">
                        Criar Novo Artigo de Carta
                      </h3>
                      <div>
                        <label className="text-xs font-bold text-slate-600 block mb-1">
                          Nome do Artigo
                        </label>
                        <Input
                          type="text"
                          required
                          value={prodName}
                          onChange={(e) => setProdName(e.target.value)}
                          placeholder="Ex: Travesseiro de Sintra"
                          className="text-xs"
                        />
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        <div className="col-span-2">
                          <label className="text-xs font-bold text-slate-600 block mb-1">
                            Categoria
                          </label>
                          <select
                            value={selectedCatForForm}
                            onChange={(e) => setProdCat(e.target.value)}
                            className="w-full px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                          >
                            {storeSettings.categories.map((cat) => (
                              <option key={cat} value={cat}>
                                {cat}
                              </option>
                            ))}
                          </select>
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1">
                            Unidade
                          </label>
                          <select
                            value={prodUnit}
                            onChange={(e) =>
                              setProdUnit(e.target.value as 'un' | 'kg' | 'dose' | 'menu')
                            }
                            className="w-full px-2.5 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                          >
                            <option value="un">un</option>
                            <option value="kg">kg</option>
                            <option value="dose">dose</option>
                            <option value="menu">menu</option>
                          </select>
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1">
                            Preço Base (€ s/ IVA)
                          </label>
                          <Input
                            type="number"
                            step="0.05"
                            min="0.05"
                            value={prodBasePrice}
                            onChange={(e) => setProdBasePrice(e.target.value)}
                            className="text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1">
                            Taxa IVA AT
                          </label>
                          <select
                            value={selectedIvaForForm}
                            onChange={(e) => setProdIva(Number(e.target.value))}
                            className="w-full px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs font-mono focus:outline-none focus:border-brand-500 focus-pos-ring"
                          >
                            {storeSettings.ivaRates.map((tax) => (
                              <option key={tax.id} value={tax.rate}>
                                {tax.rate}% ({tax.name})
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                      <div className="p-3 rounded-[var(--radius-pos)] bg-brand-50 border border-brand-200 flex items-center justify-between">
                        <span className="text-xs font-bold text-brand-900">
                          PVP Final c/ IVA ({selectedIvaForForm}%)
                        </span>
                        <span className="text-lg font-extrabold font-mono text-brand-700">
                          {formatEUR(pvpCalculated)}
                        </span>
                      </div>
                      <div className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-600">
                            Foto do Artigo (opcional)
                          </span>
                          <label className="px-2.5 py-1 rounded-lg bg-white/60 border border-slate-200/80 hover:border-brand-400 text-[11px] font-bold text-slate-700 cursor-pointer inline-flex items-center gap-1">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) =>
                                handleImageFileRead(e, (dataUrl) => {
                                  setProdImage(dataUrl);
                                  showToast('Foto do artigo carregada', undefined, 'success');
                                })
                              }
                              className="sr-only"
                            />
                            <span className="material-symbols-outlined text-[14px]">upload</span>
                            Carregar Foto
                          </label>
                        </div>
                        <div className="flex items-center gap-2">
                          <img
                            src={prodImage.trim() || IMG.pastelNata}
                            alt="Pré-visualização"
                            className="w-9 h-9 rounded-lg object-cover border border-slate-200/80 shrink-0"
                          />
                          <input
                            type="url"
                            value={prodImage.startsWith('data:') ? '' : prodImage}
                            onChange={(e) => setProdImage(e.target.value)}
                            placeholder="Ou cole o URL da foto (https://...)"
                            className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs"
                          />
                        </div>
                      </div>
                      <label className="flex items-center justify-between p-3 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 cursor-pointer">
                        <span className="text-xs font-semibold text-slate-700">
                          Imprimir na Cozinha / KDS
                        </span>
                        <input
                          type="checkbox"
                          checked={prodKitchen}
                          onChange={(e) => setProdKitchen(e.target.checked)}
                          className="w-4 h-4 accent-brand-600"
                        />
                      </label>
                      <Button type="submit" fullWidth variant="primary" size="sm">
                        Adicionar Artigo ao POS
                      </Button>
                    </form>

                    {/* Dynamic Categories Manager */}
                    <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-2.5">
                      <p className="text-xs font-bold text-slate-800">
                        Categorias da Carta ({storeSettings.categories.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {storeSettings.categories.map((cat) => (
                          <span
                            key={cat}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-slate-700 text-xs font-semibold"
                          >
                            {cat}
                            {storeSettings.categories.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeCategory(cat)}
                                title={`Remover ${cat}`}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer leading-none"
                              >
                                ×
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={newCategoryName}
                          onChange={(e) => setNewCategoryName(e.target.value)}
                          placeholder="Nova categoria..."
                          className="flex-1 px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (addCategory(newCategoryName)) setNewCategoryName('');
                          }}
                          className="px-4 py-2 rounded-[var(--radius-pos)] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0 touch-target touch-press focus-pos-ring"
                        >
                          + Criar
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right: Existing Products Edit / Delete */}
                  <div className="flex flex-col p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3 min-h-[380px]">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-bold text-slate-900">
                        Artigos Ativos ({products.length})
                      </p>
                      <input
                        type="text"
                        value={prodSearch}
                        onChange={(e) => setProdSearch(e.target.value)}
                        placeholder="Filtrar artigo..."
                        className="w-40 px-3 py-1.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                      />
                    </div>
                    <div className="flex-1 space-y-2 max-h-[500px] overflow-y-auto custom-scrollbar pr-1">
                      {products
                        .filter(
                          (p) =>
                            !prodSearch.trim() ||
                            p.name.toLowerCase().includes(prodSearch.toLowerCase()) ||
                            p.category.toLowerCase().includes(prodSearch.toLowerCase())
                        )
                        .map((p) => {
                          const isEd = editingProdId === p.id;
                          return (
                            <div
                              key={p.id}
                              className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 space-y-2"
                            >
                              <div className="flex items-center justify-between gap-2.5">
                                <div className="flex items-center gap-2.5 min-w-0">
                                  <img
                                    src={p.image}
                                    alt={p.name}
                                    className="w-9 h-9 rounded-lg object-cover border border-slate-200/80 shrink-0"
                                  />
                                  <div className="min-w-0">
                                    <p className="text-xs font-bold text-slate-900 truncate">
                                      {p.name}
                                    </p>
                                    <p className="text-[11px] text-slate-500 truncate">
                                      {p.category} • {formatEUR(p.price)} • IVA {p.ivaRate}%
                                    </p>
                                  </div>
                                </div>
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => {
                                      if (isEd) {
                                        setEditingProdId(null);
                                      } else {
                                        setEditingProdId(p.id);
                                        setEditProdName(p.name);
                                        setEditProdCat(p.category);
                                        setEditProdPrice(String(p.price));
                                        setEditProdIva(p.ivaRate);
                                        setEditProdImage(p.image);
                                      }
                                    }}
                                    className="w-7 h-7 rounded-lg bg-white/60 border border-slate-200/80 text-slate-600 hover:text-brand-700 flex items-center justify-center cursor-pointer touch-press focus-pos-ring"
                                  >
                                    <span className="material-symbols-outlined text-[15px]">
                                      {isEd ? 'close' : 'edit'}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => removeCatalogProduct(p.id)}
                                    className="w-7 h-7 rounded-lg bg-white/60 border border-slate-200/80 text-rose-500 hover:bg-rose-50 flex items-center justify-center cursor-pointer touch-press focus-pos-ring"
                                  >
                                    <span className="material-symbols-outlined text-[15px]">
                                      delete
                                    </span>
                                  </button>
                                </div>
                              </div>
                              {isEd && (
                                <div className="pt-2 border-t border-slate-100 space-y-2">
                                  <Input
                                    type="text"
                                    value={editProdName}
                                    onChange={(e) => setEditProdName(e.target.value)}
                                    className="px-2.5 py-1.5 text-xs font-semibold"
                                  />
                                  <div className="grid grid-cols-3 gap-1.5">
                                    <select
                                      value={editProdCat}
                                      onChange={(e) => setEditProdCat(e.target.value)}
                                      className="px-2 py-1.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                                    >
                                      {Array.from(
                                        new Set([...storeSettings.categories, editProdCat])
                                      ).map((c) => (
                                        <option key={c} value={c}>
                                          {c}
                                        </option>
                                      ))}
                                    </select>
                                    <Input
                                      type="number"
                                      step="0.05"
                                      value={editProdPrice}
                                      onChange={(e) => setEditProdPrice(e.target.value)}
                                      className="px-2 py-1.5 text-xs font-mono"
                                    />
                                    <select
                                      value={editProdIva}
                                      onChange={(e) => setEditProdIva(Number(e.target.value))}
                                      className="px-2 py-1.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs font-mono focus:outline-none focus:border-brand-500 focus-pos-ring"
                                    >
                                      {storeSettings.ivaRates.map((tax) => (
                                        <option key={tax.id} value={tax.rate}>
                                          {tax.rate}%
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                  <div className="flex items-center gap-1.5">
                                    <input
                                      type="url"
                                      value={editProdImage.startsWith('data:') ? '' : editProdImage}
                                      onChange={(e) => setEditProdImage(e.target.value)}
                                      placeholder="URL da foto..."
                                      className="flex-1 min-w-0 px-2.5 py-1.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                                    />
                                    <label className="px-2.5 py-1.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs font-semibold text-slate-700 cursor-pointer shrink-0">
                                      <input
                                        type="file"
                                        accept="image/*"
                                        onChange={(e) =>
                                          handleImageFileRead(e, (dataUrl) =>
                                            setEditProdImage(dataUrl)
                                          )
                                        }
                                        className="sr-only"
                                      />
                                      Foto
                                    </label>
                                  </div>
                                  <div className="flex justify-end">
                                    <Button
                                      type="button"
                                      variant="primary"
                                      size="sm"
                                      onClick={() => {
                                        const numPrice = parseFloat(
                                          editProdPrice.replace(',', '.')
                                        );
                                        if (
                                          !editProdName.trim() ||
                                          Number.isNaN(numPrice) ||
                                          numPrice <= 0
                                        )
                                          return;
                                        updateCatalogProduct(p.id, {
                                          name: editProdName.trim(),
                                          category: editProdCat,
                                          price: round2(numPrice),
                                          ivaRate: editProdIva,
                                          image: editProdImage.trim() || p.image,
                                        });
                                        setEditingProdId(null);
                                      }}
                                      className="px-3 py-1.5"
                                    >
                                      Guardar Alterações
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'Mesa' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left: Create Table & Areas */}
                  <div className="space-y-5">
                    <form
                      onSubmit={handleCreateTable}
                      className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3"
                    >
                      <h3 className="text-sm font-bold text-slate-900">Criar Nova Mesa no Salão</h3>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1">
                            Código da Mesa
                          </label>
                          <Input
                            type="text"
                            required
                            value={tableCode}
                            onChange={(e) => setTableCode(e.target.value)}
                            className="text-xs font-mono"
                          />
                        </div>
                        <div>
                          <label className="text-xs font-bold text-slate-600 block mb-1">
                            Lugares
                          </label>
                          <Input
                            type="number"
                            min={1}
                            max={20}
                            value={tableSeats}
                            onChange={(e) => setTableSeats(e.target.value)}
                            className="text-xs font-mono"
                          />
                        </div>
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-600 block mb-1">
                          Zona / Sala
                        </label>
                        <select
                          value={selectedAreaForForm}
                          onChange={(e) => setTableArea(e.target.value)}
                          className="w-full px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                        >
                          {storeSettings.tableAreas.map((area) => (
                            <option key={area} value={area}>
                              {area}
                            </option>
                          ))}
                        </select>
                      </div>
                      <Button type="submit" fullWidth variant="primary" size="sm">
                        Criar Mesa
                      </Button>
                    </form>

                    {/* Dynamic Table Areas / Salas */}
                    <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-2.5">
                      <p className="text-xs font-bold text-slate-800">
                        Salas / Áreas ({storeSettings.tableAreas.length})
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {storeSettings.tableAreas.map((area) => (
                          <span
                            key={area}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-slate-700 text-xs font-semibold"
                          >
                            {area}
                            {storeSettings.tableAreas.length > 1 && (
                              <button
                                type="button"
                                onClick={() => removeTableArea(area)}
                                className="text-slate-400 hover:text-rose-600 cursor-pointer leading-none"
                              >
                                ×
                              </button>
                            )}
                          </span>
                        ))}
                      </div>
                      <div className="flex gap-2 pt-1">
                        <input
                          type="text"
                          value={newAreaName}
                          onChange={(e) => setNewAreaName(e.target.value)}
                          placeholder="Nova sala / esplanada..."
                          className="flex-1 px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (addTableArea(newAreaName)) setNewAreaName('');
                          }}
                          className="px-4 py-2 rounded-[var(--radius-pos)] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer shrink-0 touch-target touch-press focus-pos-ring"
                        >
                          + Criar
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Right: Existing Tables List */}
                  <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3 flex flex-col">
                    <p className="text-sm font-bold text-slate-900">
                      Mesas Ativas ({tables.length})
                    </p>
                    <div className="flex-1 space-y-2 max-h-[460px] overflow-y-auto custom-scrollbar pr-1">
                      {tables.map((t) => {
                        const isEd = editingTableId === t.id;
                        return (
                          <div
                            key={t.id}
                            className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-slate-900">
                                  {t.code}{' '}
                                  <span className="text-[11px] font-normal text-slate-500">
                                    • {t.area} • {t.seats} lug.
                                  </span>
                                </p>
                              </div>
                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEd) {
                                      setEditingTableId(null);
                                    } else {
                                      setEditingTableId(t.id);
                                      setEditTableCode(t.code);
                                      setEditTableArea(t.area);
                                      setEditTableSeats(String(t.seats));
                                    }
                                  }}
                                  className="w-7 h-7 rounded-lg bg-white/60 border border-slate-200/80 text-slate-600 hover:text-brand-700 flex items-center justify-center cursor-pointer touch-press focus-pos-ring"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    {isEd ? 'close' : 'edit'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeTable(t.id)}
                                  className="w-7 h-7 rounded-lg bg-white/60 border border-slate-200/80 text-rose-500 hover:bg-rose-50 flex items-center justify-center cursor-pointer touch-press focus-pos-ring"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    delete
                                  </span>
                                </button>
                              </div>
                            </div>
                            {isEd && (
                              <div className="pt-2 border-t border-slate-100 grid grid-cols-4 gap-1.5">
                                <Input
                                  type="text"
                                  value={editTableCode}
                                  onChange={(e) => setEditTableCode(e.target.value)}
                                  placeholder="Código"
                                  className="px-2 py-1.5 text-xs font-mono"
                                />
                                <select
                                  value={editTableArea}
                                  onChange={(e) => setEditTableArea(e.target.value)}
                                  className="col-span-2 px-2 py-1.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                                >
                                  {Array.from(
                                    new Set([...storeSettings.tableAreas, editTableArea])
                                  ).map((a) => (
                                    <option key={a} value={a}>
                                      {a}
                                    </option>
                                  ))}
                                </select>
                                <Input
                                  type="number"
                                  min={1}
                                  max={20}
                                  value={editTableSeats}
                                  onChange={(e) => setEditTableSeats(e.target.value)}
                                  placeholder="Lug."
                                  className="px-2 py-1.5 text-xs font-mono"
                                />
                                <Button
                                  type="button"
                                  variant="primary"
                                  size="sm"
                                  onClick={() => {
                                    if (!editTableCode.trim()) return;
                                    updateTable(t.id, {
                                      code: editTableCode.trim(),
                                      area: editTableArea,
                                      seats: Number(editTableSeats) || 4,
                                    });
                                    setEditingTableId(null);
                                  }}
                                  className="col-span-4 py-1.5"
                                >
                                  Guardar Mesa
                                </Button>
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {modalTab === 'IVA' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left: Dynamic Tax Rates Manager */}
                  <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3">
                    <div>
                      <h3 className="text-sm font-bold text-slate-900">
                        Taxas de IVA Configuradas
                      </h3>
                      <p className="text-xs text-slate-500">
                        Crie ou edite as taxas usadas nos artigos e documentos fiscais
                      </p>
                    </div>

                    <div className="space-y-2">
                      {storeSettings.ivaRates.map((tax) => {
                        const isEd = editingIvaId === tax.id;
                        return (
                          <div
                            key={tax.id}
                            className="p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 space-y-2"
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span className="px-2.5 py-1 rounded-lg bg-brand-700 text-white text-xs font-extrabold font-mono shrink-0">
                                  {tax.rate}%
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs font-bold text-slate-900 truncate">
                                    {tax.name}
                                  </p>
                                  <p className="text-[11px] font-mono text-slate-500">
                                    Código AT: {tax.code}
                                  </p>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (isEd) {
                                      setEditingIvaId(null);
                                    } else {
                                      setEditingIvaId(tax.id);
                                      setEditIvaName(tax.name);
                                      setEditIvaRate(String(tax.rate));
                                      setEditIvaCode(tax.code);
                                    }
                                  }}
                                  className="w-7 h-7 rounded-lg bg-white/60 border border-slate-200/80 text-slate-600 hover:text-brand-700 flex items-center justify-center cursor-pointer touch-press focus-pos-ring"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    {isEd ? 'close' : 'edit'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => removeIvaRate(tax.id)}
                                  disabled={storeSettings.ivaRates.length <= 1}
                                  className="w-7 h-7 rounded-lg bg-white/60 border border-slate-200/80 text-rose-500 hover:bg-rose-50 disabled:opacity-30 flex items-center justify-center cursor-pointer touch-press focus-pos-ring"
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    delete
                                  </span>
                                </button>
                              </div>
                            </div>

                            {isEd && (
                              <form
                                onSubmit={(e) => handleSaveEditIva(e, tax.id)}
                                className="pt-2 border-t border-slate-100 space-y-2"
                              >
                                <div className="grid grid-cols-4 gap-1.5">
                                  <input
                                    type="text"
                                    required
                                    value={editIvaName}
                                    onChange={(e) => setEditIvaName(e.target.value)}
                                    placeholder="Nome"
                                    className="col-span-2 px-2.5 py-1.5 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                                  />
                                  <Input
                                    type="number"
                                    step="0.5"
                                    min="0"
                                    max="100"
                                    required
                                    value={editIvaRate}
                                    onChange={(e) => setEditIvaRate(e.target.value)}
                                    placeholder="%"
                                    className="px-2 py-1.5 text-xs font-mono"
                                  />
                                  <Input
                                    type="text"
                                    maxLength={5}
                                    value={editIvaCode}
                                    onChange={(e) => setEditIvaCode(e.target.value)}
                                    placeholder="Cód."
                                    className="px-2 py-1.5 text-xs font-mono uppercase"
                                  />
                                </div>
                                <div className="flex justify-end gap-1.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingIvaId(null)}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button type="submit" variant="primary" size="sm">
                                    Guardar Taxa
                                  </Button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    <form
                      onSubmit={handleAddIvaRate}
                      className="p-3 rounded-[var(--radius-pos)] bg-white border border-dashed border-slate-300 space-y-2.5"
                    >
                      <p className="text-xs font-bold text-slate-700">Adicionar Nova Taxa IVA</p>
                      <div className="grid grid-cols-4 gap-1.5">
                        <input
                          type="text"
                          required
                          value={newIvaName}
                          onChange={(e) => setNewIvaName(e.target.value)}
                          placeholder="Ex: Isento / Açores"
                          className="col-span-2 px-2.5 py-2 rounded-[var(--radius-pos)] bg-white/60 border border-slate-200/80 text-xs focus:outline-none focus:border-brand-500 focus-pos-ring"
                        />
                        <Input
                          type="number"
                          step="0.5"
                          min="0"
                          max="100"
                          required
                          value={newIvaRate}
                          onChange={(e) => setNewIvaRate(e.target.value)}
                          placeholder="Taxa %"
                          className="px-2.5 py-2 text-xs font-mono"
                        />
                        <Input
                          type="text"
                          maxLength={5}
                          value={newIvaCode}
                          onChange={(e) => setNewIvaCode(e.target.value)}
                          placeholder="ISE"
                          className="px-2.5 py-2 text-xs font-mono uppercase"
                        />
                      </div>
                      <button
                        type="submit"
                        className="w-full py-2 rounded-[var(--radius-pos)] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer touch-press focus-pos-ring"
                      >
                        + Criar Taxa IVA
                      </button>
                    </form>
                  </div>

                  {/* Right: Dados Fiscais & Impressoras */}
                  <form
                    onSubmit={handleSaveStore}
                    className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3"
                  >
                    <h3 className="text-sm font-bold text-slate-900">
                      Dados Fiscais, Impressoras & AT
                    </h3>
                    <div>
                      <label className="text-xs font-bold text-slate-600 block mb-1">
                        Denominação Social
                      </label>
                      <Input
                        type="text"
                        value={storeName}
                        onChange={(e) => setStoreName(e.target.value)}
                        className="text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-xs font-bold text-slate-600 block mb-1">
                          NIF da Empresa
                        </label>
                        <Input
                          type="text"
                          value={storeNif}
                          onChange={(e) => setStoreNif(e.target.value)}
                          className="text-xs font-mono"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-600 block mb-1">
                          Telefone
                        </label>
                        <Input
                          type="text"
                          value={storePhone}
                          onChange={(e) => setStorePhone(e.target.value)}
                          className="text-xs font-mono"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600 block mb-1">
                        Morada Fiscal
                      </label>
                      <Input
                        type="text"
                        value={storeAddress}
                        onChange={(e) => setStoreAddress(e.target.value)}
                        className="text-xs"
                      />
                    </div>
                    <div>
                      <label className="text-xs font-bold text-slate-600 block mb-1">
                        Série & ATCUD Ativo
                      </label>
                      <Input
                        type="text"
                        value={storeSeries}
                        onChange={(e) => setStoreSeries(e.target.value)}
                        className="text-xs font-mono"
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div>
                        <label className="text-xs font-bold text-slate-600 block mb-1">
                          Impressora Balcão
                        </label>
                        <Input
                          type="text"
                          value={printerBalcao}
                          onChange={(e) => setPrinterBalcao(e.target.value)}
                          className="text-xs"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-bold text-slate-600 block mb-1">
                          Impressora Cozinha / Forno
                        </label>
                        <Input
                          type="text"
                          value={printerCozinha}
                          onChange={(e) => setPrinterCozinha(e.target.value)}
                          className="text-xs"
                        />
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <label className="flex items-center justify-between p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 cursor-pointer">
                        <span className="text-xs font-semibold text-slate-700">
                          Imprimir Talão Auto
                        </span>
                        <input
                          type="checkbox"
                          checked={autoPrint}
                          onChange={(e) => setAutoPrint(e.target.checked)}
                          className="w-4 h-4 accent-brand-600"
                        />
                      </label>
                      <label className="flex items-center justify-between p-2.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 cursor-pointer">
                        <span className="text-xs font-semibold text-slate-700">
                          Webservice AT Auto
                        </span>
                        <input
                          type="checkbox"
                          checked={autoAt}
                          onChange={(e) => setAutoAt(e.target.checked)}
                          className="w-4 h-4 accent-brand-600"
                        />
                      </label>
                    </div>
                    <Button type="submit" fullWidth variant="primary" size="sm">
                      Guardar Definições Fiscais
                    </Button>
                  </form>
                </div>
              )}

              {modalTab === 'Equipa' && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {/* Left: Existing Staff & Inline Edit */}
                  <div className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3 flex flex-col">
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">
                          Equipa, Roles & Vistas
                        </h3>
                        <p className="text-xs text-slate-500">
                          Defina o cargo, PIN e ecrãs visíveis para cada operador
                        </p>
                      </div>
                      <span className="text-xs font-bold px-2.5 py-1 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-slate-600 font-mono">
                        {staff.length} ativos
                      </span>
                    </div>

                    <div className="flex-1 space-y-2.5 max-h-[520px] overflow-y-auto custom-scrollbar pr-1">
                      {staff.map((m) => {
                        const isCurrent = m.id === currentOperator.id;
                        const isEditing = editingStaffId === m.id;
                        const isConfirmingDelete = confirmDeleteStaffId === m.id;
                        const memberScreens =
                          m.allowedScreens && m.allowedScreens.length > 0
                            ? m.allowedScreens
                            : ALL_POS_SCREENS;
                        const hasAllScreens = memberScreens.length >= ALL_POS_SCREENS.length;

                        return (
                          <div
                            key={m.id}
                            className={`p-3 rounded-[var(--radius-pos)] border transition-colors ${
                              isEditing
                                ? 'bg-brand-50/50 border-brand-400'
                                : 'bg-white border-slate-200/80'
                            }`}
                          >
                            <div className="flex items-center justify-between gap-2">
                              <div className="flex items-center gap-2.5 min-w-0">
                                <span
                                  className={`w-9 h-9 rounded-[var(--radius-pos)] ${m.avatarBg} text-white text-xs font-bold flex items-center justify-center shrink-0`}
                                >
                                  {m.initials}
                                </span>
                                <div className="min-w-0">
                                  <div className="flex items-center gap-1.5">
                                    <p className="text-xs font-bold text-slate-900 truncate">
                                      {m.name}
                                    </p>
                                    {isCurrent && (
                                      <span className="px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[9px] font-bold uppercase tracking-wide shrink-0">
                                        Sessão
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                                    <span className="text-[11px] text-slate-500 truncate">
                                      {m.role}
                                    </span>
                                    <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-white/60 border border-slate-200/80 text-slate-600 shrink-0">
                                      {hasAllScreens
                                        ? 'Acesso Total'
                                        : `${memberScreens.length} vistas`}
                                    </span>
                                  </div>
                                </div>
                              </div>

                              <div className="flex items-center gap-1 shrink-0">
                                <button
                                  type="button"
                                  title="Editar role, vistas e PIN"
                                  onClick={() =>
                                    isEditing ? setEditingStaffId(null) : startEditStaff(m)
                                  }
                                  className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors touch-press focus-pos-ring ${
                                    isEditing
                                      ? 'bg-brand-700 text-white border-brand-600'
                                      : 'bg-white/60 text-slate-600 border-slate-200/80 hover:border-brand-400 hover:text-brand-700'
                                  }`}
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    {isEditing ? 'close' : 'tune'}
                                  </span>
                                </button>
                                <button
                                  type="button"
                                  title={
                                    isCurrent ? 'Operador em sessão ativa' : 'Apagar operador'
                                  }
                                  onClick={() => {
                                    if (isCurrent || staff.length <= 1) {
                                      removeStaffMember(m.id);
                                      return;
                                    }
                                    setEditingStaffId(null);
                                    setConfirmDeleteStaffId(isConfirmingDelete ? null : m.id);
                                  }}
                                  className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer transition-colors touch-press focus-pos-ring ${
                                    isCurrent || staff.length <= 1
                                      ? 'bg-slate-100 text-slate-300 border-slate-200'
                                      : isConfirmingDelete
                                      ? 'bg-rose-600 text-white border-rose-600'
                                      : 'bg-white/60 text-rose-500 border-slate-200/80 hover:bg-rose-50 hover:border-rose-300'
                                  }`}
                                >
                                  <span className="material-symbols-outlined text-[15px]">
                                    delete
                                  </span>
                                </button>
                              </div>
                            </div>

                            {isConfirmingDelete && (
                              <div className="mt-2.5 pt-2 border-t border-rose-200/80 flex items-center justify-between gap-2">
                                <span className="text-xs font-semibold text-rose-700">
                                  Apagar {m.name}?
                                </span>
                                <div className="flex items-center gap-1.5">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setConfirmDeleteStaffId(null)}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="danger"
                                    size="sm"
                                    onClick={() => {
                                      removeStaffMember(m.id);
                                      setConfirmDeleteStaffId(null);
                                    }}
                                  >
                                    Confirmar
                                  </Button>
                                </div>
                              </div>
                            )}

                            {isEditing && (
                              <form
                                onSubmit={(e) => handleSaveEditStaff(e, m.id)}
                                className="mt-3 pt-3 border-t border-brand-200/70 space-y-2.5"
                              >
                                <div className="grid grid-cols-2 gap-2">
                                  <Input
                                    type="text"
                                    required
                                    value={editStaffName}
                                    onChange={(e) => setEditStaffName(e.target.value)}
                                    placeholder="Nome completo"
                                    className="px-2.5 py-1.5 text-xs font-semibold"
                                  />
                                  <Input
                                    type="password"
                                    inputMode="numeric"
                                    maxLength={4}
                                    value={editStaffPin}
                                    onChange={(e) =>
                                      setEditStaffPin(
                                        e.target.value.replace(/\D/g, '').slice(0, 4)
                                      )
                                    }
                                    placeholder="Novo PIN (4 díg.)"
                                    className="px-2.5 py-1.5 text-xs font-mono font-bold"
                                  />
                                </div>

                                <div className="space-y-1.5">
                                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block">
                                    Role / Cargo
                                  </label>
                                  <select
                                    value={editStaffRolePresetId}
                                    onChange={(e) => handleSelectEditRolePreset(e.target.value)}
                                    className="w-full px-2.5 py-1.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs font-semibold text-slate-800 focus:outline-none focus:border-brand-500 focus-pos-ring"
                                  >
                                    {STAFF_ROLE_PRESETS.map((preset) => (
                                      <option key={preset.id} value={preset.id}>
                                        {preset.label}
                                      </option>
                                    ))}
                                    <option value="custom">Personalizado...</option>
                                  </select>
                                  {editStaffRolePresetId === 'custom' && (
                                    <Input
                                      type="text"
                                      required
                                      value={editStaffRole}
                                      onChange={(e) => setEditStaffRole(e.target.value)}
                                      placeholder="Nome do cargo personalizado"
                                      className="px-2.5 py-1.5 text-xs"
                                    />
                                  )}
                                </div>

                                <div className="space-y-1.5">
                                  <div className="flex items-center justify-between">
                                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                                      Vistas Permitidas ({editStaffAllowedScreens.length}/
                                      {POS_SCREEN_OPTIONS.length})
                                    </span>
                                    <button
                                      type="button"
                                      onClick={() => setEditStaffAllowedScreens(ALL_POS_SCREENS)}
                                      className="text-[11px] font-bold text-brand-700 hover:underline cursor-pointer"
                                    >
                                      Selecionar todas
                                    </button>
                                  </div>
                                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1">
                                    {POS_SCREEN_OPTIONS.map((opt) => {
                                      const checked = editStaffAllowedScreens.includes(opt.id);
                                      return (
                                        <button
                                          key={opt.id}
                                          type="button"
                                          onClick={() =>
                                            toggleScreenInList(
                                              opt.id,
                                              editStaffAllowedScreens,
                                              setEditStaffAllowedScreens,
                                              editStaffDefaultScreen,
                                              setEditStaffDefaultScreen
                                            )
                                          }
                                          className={`px-2 py-1 rounded-lg border text-[10px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer text-left touch-press focus-pos-ring ${
                                            checked
                                              ? 'bg-brand-700 text-white border-brand-600'
                                              : 'bg-white text-slate-600 border-slate-200/80 hover:bg-slate-100'
                                          }`}
                                        >
                                          <span className="material-symbols-outlined text-[13px] shrink-0">
                                            {opt.icon}
                                          </span>
                                          <span className="truncate">{opt.label}</span>
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>

                                <div>
                                  <label className="text-[10px] font-bold uppercase tracking-wider text-slate-500 block mb-1">
                                    Vista Inicial (após PIN)
                                  </label>
                                  <select
                                    value={editStaffDefaultScreen}
                                    onChange={(e) =>
                                      setEditStaffDefaultScreen(e.target.value as ScreenId)
                                    }
                                    className="w-full px-2.5 py-1.5 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs text-slate-800 focus:outline-none focus:border-brand-500 focus-pos-ring"
                                  >
                                    {POS_SCREEN_OPTIONS.filter((o) =>
                                      editStaffAllowedScreens.includes(o.id)
                                    ).map((o) => (
                                      <option key={o.id} value={o.id}>
                                        {o.label}
                                      </option>
                                    ))}
                                  </select>
                                </div>

                                <div className="flex items-center justify-end gap-2 pt-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => setEditingStaffId(null)}
                                  >
                                    Cancelar
                                  </Button>
                                  <Button type="submit" variant="primary" size="sm">
                                    Guardar Operador
                                  </Button>
                                </div>
                              </form>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: Add New Staff */}
                  <form
                    onSubmit={handleAddStaff}
                    className="p-4 rounded-[var(--radius-pos-lg)] bg-white/60 border border-slate-200/80 space-y-3"
                  >
                    <h3 className="text-sm font-bold text-slate-900">Adicionar Novo Colaborador</h3>
                    <div className="grid grid-cols-2 gap-2.5">
                      <Input
                        type="text"
                        required
                        value={staffName}
                        onChange={(e) => setStaffName(e.target.value)}
                        placeholder="Nome completo"
                        className="text-xs"
                      />
                      <Input
                        type="password"
                        inputMode="numeric"
                        required
                        maxLength={4}
                        value={staffPin}
                        onChange={(e) => setStaffPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                        placeholder="PIN 4 dígitos"
                        className="text-xs font-mono"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="text-xs font-bold text-slate-600 block">Role / Cargo</label>
                      <select
                        value={staffRolePresetId}
                        onChange={(e) => handleSelectNewRolePreset(e.target.value)}
                        className="w-full px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs font-semibold text-slate-800 focus:outline-none focus:border-brand-500 focus-pos-ring"
                      >
                        {STAFF_ROLE_PRESETS.map((preset) => (
                          <option key={preset.id} value={preset.id}>
                            {preset.label}
                          </option>
                        ))}
                        <option value="custom">Personalizado...</option>
                      </select>
                      {staffRolePresetId === 'custom' && (
                        <Input
                          type="text"
                          required
                          value={staffRole}
                          onChange={(e) => setStaffRole(e.target.value)}
                          placeholder="Nome do cargo personalizado"
                          className="text-xs"
                        />
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-600">
                          Vistas que pode ver ({staffAllowedScreens.length}/
                          {POS_SCREEN_OPTIONS.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setStaffAllowedScreens(ALL_POS_SCREENS)}
                          className="text-xs font-bold text-brand-700 hover:underline cursor-pointer"
                        >
                          Todas
                        </button>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                        {POS_SCREEN_OPTIONS.map((opt) => {
                          const checked = staffAllowedScreens.includes(opt.id);
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() =>
                                toggleScreenInList(
                                  opt.id,
                                  staffAllowedScreens,
                                  setStaffAllowedScreens,
                                  staffDefaultScreen,
                                  setStaffDefaultScreen
                                )
                              }
                              className={`px-2.5 py-1.5 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 transition-colors cursor-pointer text-left touch-press focus-pos-ring ${
                                checked
                                  ? 'bg-brand-700 text-white border-brand-600'
                                  : 'bg-white text-slate-600 border-slate-200/80 hover:bg-slate-100'
                              }`}
                            >
                              <span className="material-symbols-outlined text-[14px] shrink-0">
                                {opt.icon}
                              </span>
                              <span className="truncate">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="text-xs font-bold text-slate-600 block mb-1">
                        Vista Inicial
                      </label>
                      <select
                        value={staffDefaultScreen}
                        onChange={(e) => setStaffDefaultScreen(e.target.value as ScreenId)}
                        className="w-full px-3 py-2 rounded-[var(--radius-pos)] bg-white border border-slate-200/80 text-xs text-slate-800 focus:outline-none focus:border-brand-500 focus-pos-ring"
                      >
                        {POS_SCREEN_OPTIONS.filter((o) =>
                          staffAllowedScreens.includes(o.id)
                        ).map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <button
                      type="submit"
                      className="w-full py-2.5 rounded-[var(--radius-pos)] bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer touch-press focus-pos-ring"
                    >
                      Adicionar Operador
                    </button>
                  </form>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
