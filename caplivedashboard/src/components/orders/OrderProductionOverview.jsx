import React from 'react';
import { FileSpreadsheet, PackageCheck, CheckCircle2, Minus } from 'lucide-react';

const PACKAGE_INCLUDED_ACCESSORIES = {
  basichue: ['Standard æske'],
  standard: ['Standard æske'],
  luksus: [
    'Luksus æske',
    'Navne broderi',
    'Huekuglepen',
    'Silkepude',
    'Ekstra korkarde',
    'Handsker',
    'Luksus champagneglas',
    'Fløjte',
    '1x Lille flag',
  ],
  premium: [
    'Premium æske (Sort velour)',
    'Navne broderi',
    'Skolebroderi',
    'Broderi foran',
    'Top broderi',
    'Skygge lasergravering',
    'Svederem lasergravering',
    'Huekuglepen',
    'Silkepude',
    'Ekstra korkarde',
    'Handsker',
    'Store kuglepen',
    'Smart Tag',
    'Lyskugle',
    'Luksus champagneglas',
    'Fløjte',
    'Trompet',
    'Bucketpins',
    '2x Lille flag',
  ],
};

const KNOWN_ACCESSORY_KEYS = [
  'Hueæske',
  'Premium æske',
  'Huekuglepen',
  'Silkepude',
  'Ekstra korkarde',
  'Ekstra korkarde Text',
  'Flag 1',
  'Flag 2',
  'Flag 3',
  'Handsker',
  'Store kuglepen',
  'Smart Tag',
  'Lyskugle',
  'Luksus champagneglas',
  'Fløjte',
  'Trompet',
  'Bucketpins',
  'Saks',
  'Champagne sabel',
];

const FALLBACK_EXCEL_COLUMNS = [
  { fieldKey: 'orderNumber', headerLabel: 'Order nr', sortOrder: 1 },
  { fieldKey: 'options.STØRRELSE.Vælg størrelse', headerLabel: 'Size', sortOrder: 3 },
  { fieldKey: 'options.KOKARDE.Roset farve', headerLabel: 'Rosette Color', sortOrder: 4 },
  { fieldKey: 'options.KOKARDE.Type', headerLabel: 'Cockade Insignia', sortOrder: 5 },
  { fieldKey: 'options.KOKARDE.Emblem', headerLabel: 'Emblem Color', sortOrder: 6 },
  { fieldKey: 'options.KOKARDE.Kokarde', headerLabel: 'Cockade Style', sortOrder: 7 },
  { fieldKey: 'options.BRODERI.Navne broderi', headerLabel: 'Back Embroidery Name', sortOrder: 8 },
  { fieldKey: 'options.BRODERI.Broderifarve', headerLabel: 'Back Embroidery Color', sortOrder: 9 },
  { fieldKey: 'options.UDDANNELSESBÅND.Broderi foran', headerLabel: 'Front Embroidery Name', sortOrder: 10 },
  { fieldKey: 'options.UDDANNELSESBÅND.Broderi farve', headerLabel: 'Front Embroidery Color', sortOrder: 11 },
  { fieldKey: 'options.BRODERI.Skolebroderi', headerLabel: 'School Embroidery Text', sortOrder: 12 },
  { fieldKey: 'options.BRODERI.Skolebroderi farve', headerLabel: 'School Embroidery Color', sortOrder: 13 },
  { fieldKey: 'options.BETRÆK.Farve', headerLabel: 'Cover Color', sortOrder: 14 },
  { fieldKey: 'options.BRODERI.Top broderi', headerLabel: 'Top Embroidery', sortOrder: 15 },
  { fieldKey: 'options.BRODERI.Top broderi farve', headerLabel: 'Top Embroidery Color', sortOrder: 15.5 },
  { fieldKey: 'options.BETRÆK.Topkant', headerLabel: 'Top Edging', sortOrder: 16 },
  { fieldKey: 'options.BETRÆK.Kantbånd', headerLabel: 'Edge Ribbon', sortOrder: 17 },
  { fieldKey: 'options.BETRÆK.Stjerner', headerLabel: 'Stars', sortOrder: 18 },
  { fieldKey: 'options.BETRÆK.Stjerner farve', headerLabel: 'Stars Color', sortOrder: 18.5 },
  { fieldKey: 'options.BETRÆK.Flagbånd', headerLabel: 'Flag Ribbon', sortOrder: 19 },
  { fieldKey: 'options.FOER.Svederem', headerLabel: 'Sweatband Material', sortOrder: 20 },
  { fieldKey: 'options.FOER.Svederem lasergravering', headerLabel: 'Sweatband Laser Engraving', sortOrder: 20.1 },
  { fieldKey: 'options.FOER.Svederemgravering Line 1', headerLabel: 'Sweatband Line 1', sortOrder: 20.2 },
  { fieldKey: 'options.FOER.Svederemgravering Line 2', headerLabel: 'Sweatband Line 2', sortOrder: 20.3 },
  { fieldKey: 'options.FOER.Svederemgravering Line 3', headerLabel: 'Sweatband Line 3', sortOrder: 20.4 },
  { fieldKey: 'options.FOER.Farve', headerLabel: 'Inner Lining Color', sortOrder: 21 },
  { fieldKey: 'options.FOER.Sløjfe', headerLabel: 'Bow Color', sortOrder: 22 },
  { fieldKey: 'options.FOER.Foer', headerLabel: 'Lining Material', sortOrder: 23 },
  { fieldKey: 'options.UDDANNELSESBÅND.Hagerem', headerLabel: 'Chinstrap', sortOrder: 25 },
  { fieldKey: 'options.UDDANNELSESBÅND.Knap farve', headerLabel: 'Button Color', sortOrder: 26 },
  { fieldKey: 'options.SKYGGE.Type', headerLabel: 'Brim Type', sortOrder: 27 },
  { fieldKey: 'options.SKYGGE.Materiale', headerLabel: 'Brim Edge', sortOrder: 28 },
  { fieldKey: 'options.SKYGGE.Skyggebånd', headerLabel: 'Shadow Band', sortOrder: 29 },
  { fieldKey: 'options.SKYGGE.Laserengravering', headerLabel: 'Laserengravering', sortOrder: 29.5 },
  { fieldKey: 'options.SKYGGE.Skyggegravering Line 1', headerLabel: 'Line 1', sortOrder: 30 },
  { fieldKey: 'options.SKYGGE.Skyggegravering Line 2', headerLabel: 'Line 2', sortOrder: 31 },
  { fieldKey: 'options.SKYGGE.Skyggegravering Line 3', headerLabel: 'Line 3', sortOrder: 32 },
  { fieldKey: 'options.UDDANNELSESBÅND.Huebånd', headerLabel: 'Band Pattern', sortOrder: 35 },
  { fieldKey: 'options.UDDANNELSESBÅND.Materiale', headerLabel: 'Band Material', sortOrder: 36 },
];

const resolveFieldValue = (order, customerDetails, selectedOptions, fieldKey) => {
  if (!fieldKey) return '';
  if (fieldKey.startsWith('static:')) {
    const val = fieldKey.substring(7);
    const idx = val.lastIndexOf('::');
    return idx !== -1 ? val.substring(0, idx) : val;
  }

  const directMap = {
    orderNumber: order?.orderNumber || '',
    program: order?.program || '',
    packageName: order?.packageName || '',
    customerEmail: order?.customerEmail || '',
    customerName: `${customerDetails?.firstName || ''} ${customerDetails?.lastName || ''}`.trim() || customerDetails?.name || '',
    customerPhone: customerDetails?.phone || '',
    schoolName: customerDetails?.Skolenavn || customerDetails?.schoolName || '',
    totalPrice: order?.totalPrice ?? '',
    currency: order?.currency || 'DKK',
  };
  if (directMap[fieldKey] !== undefined) return directMap[fieldKey];

  if (fieldKey.startsWith('options.')) {
    const parts = fieldKey.replace('options.', '').split('.');
    let cur = selectedOptions;
    for (const part of parts) {
      if (!cur || typeof cur !== 'object') return '';
      if (cur[part] !== undefined) {
        cur = cur[part];
      } else {
        const found = Object.keys(cur).find((k) => k.toLowerCase() === part.toLowerCase());
        if (found) cur = cur[found];
        else return '';
      }
    }
    if (Array.isArray(cur)) {
      return cur.map((x) => (typeof x === 'object' && x !== null ? (x.name || x.value || '') : String(x))).filter(Boolean).join(', ');
    }
    if (typeof cur === 'object' && cur !== null) {
      return cur.name || cur.value || cur.label || '';
    }
    return cur === null || cur === undefined ? '' : String(cur);
  }
  return '';
};

// Uploaded photos are stored as long base64 text: show the picture instead.
const FieldValue = ({ value }) => {
  const text = String(value ?? '').trim();
  if (text === '') return '—';
  if (text.startsWith('data:image')) {
    return <img src={text} alt="Uploaded picture" className="mt-1 h-20 w-20 rounded border border-slate-200 object-cover" />;
  }
  return text.startsWith('data:') ? 'Uploaded file' : text;
};

const isPositiveOption = (val) => {
  const s = String(val ?? '').trim().toLowerCase();
  return s !== '' && s !== 'no' && s !== 'nej' && s !== 'none' && s !== 'ingen' && s !== 'fravalgt' && s !== 'x';
};

const OrderProductionOverview = ({ order, customerDetails = {}, selectedOptions = {}, excelColumns = [] }) => {
  const columns = (Array.isArray(excelColumns) && excelColumns.length > 0
    ? excelColumns.filter((c) => c.isVisible !== false)
    : FALLBACK_EXCEL_COLUMNS
  ).slice().sort((a, b) => (a.sortOrder ?? 999) - (b.sortOrder ?? 999));

  const pkgKey = String(order?.packageName || 'standard').trim().toLowerCase();
  const includedItems = PACKAGE_INCLUDED_ACCESSORIES[pkgKey] || PACKAGE_INCLUDED_ACCESSORIES.standard;

  const tilbehor = selectedOptions?.TILBEHØR || {};
  const selectedFlags = Array.isArray(tilbehor.selectedFlags) ? tilbehor.selectedFlags : [];

  const allAccessoryKeys = [
    ...KNOWN_ACCESSORY_KEYS,
    ...Object.keys(tilbehor).filter(
      (k) => !KNOWN_ACCESSORY_KEYS.some((known) => known.toLowerCase() === k.toLowerCase()) && k !== 'selectedFlags'
    ),
  ];

  return (
    <div className="space-y-6">
      {/* 1. Complete Cap Specifications in Exact Production Excel Order */}
      <div className="bg-white border border-slate-200 rounded p-5">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-800">
              Complete Cap Specifications (Production Excel Order)
            </h3>
          </div>
          <span className="text-[11px] font-bold text-slate-500 uppercase">
            {columns.length} Columns
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {columns.map((col, idx) => {
            const rawVal = resolveFieldValue(order, customerDetails, selectedOptions, col.fieldKey);
            const hasValue = isPositiveOption(rawVal);
            return (
              <div
                key={`${col.fieldKey}-${idx}`}
                className={`p-2.5 rounded border text-xs flex flex-col ${
                  hasValue ? 'bg-slate-50 border-slate-200' : 'bg-white border-slate-100 opacity-70'
                }`}
              >
                <span className="text-[10px] font-bold uppercase tracking-wider text-slate-500">
                  {idx + 1}. {col.headerLabel}
                </span>
                <span className={`mt-1 font-bold break-words ${hasValue ? 'text-slate-900' : 'text-slate-400 italic'}`}>
                  <FieldValue value={rawVal} />
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* 2. Complete Accessories Overview (Package-Included + Ordered Add-ons) */}
      <div className="bg-white border border-slate-200 rounded p-5">
        <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
          <div className="flex items-center gap-2">
            <PackageCheck className="h-4 w-4 text-blue-600" />
            <h3 className="text-sm font-bold text-slate-800">
              Complete Accessories Overview
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded bg-blue-50 text-blue-700 text-[11px] font-bold uppercase">
            Package: {order?.packageName || 'standard'}
          </span>
        </div>

        {/* Included in Package */}
        <div className="mb-5">
          <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            Included in Selected Package ({order?.packageName || 'standard'})
          </h4>
          <div className="flex flex-wrap gap-2">
            {includedItems.map((item) => (
              <span
                key={item}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold"
              >
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                {item}
              </span>
            ))}
          </div>
        </div>

        {/* Selected & All TILBEHØR Add-on Fields */}
        <div>
          <h4 className="text-[10px] font-bold uppercase tracking-widest text-slate-500 mb-2">
            All Accessories &amp; Add-ons (TILBEHØR)
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {allAccessoryKeys.map((key) => {
              const matchedKey = Object.keys(tilbehor).find((k) => k.toLowerCase() === key.toLowerCase());
              const val = matchedKey ? tilbehor[matchedKey] : '';
              const active = isPositiveOption(val);
              return (
                <div
                  key={key}
                  className={`p-2.5 rounded border text-xs flex items-center justify-between gap-2 ${
                    active ? 'bg-blue-50/60 border-blue-200' : 'bg-slate-50/40 border-slate-100'
                  }`}
                >
                  <span className="font-semibold text-slate-700">{key}</span>
                  {active ? (
                    <span className="inline-flex items-center gap-1 font-bold text-blue-800">
                      <CheckCircle2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                      <FieldValue value={val} />
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 text-slate-400 font-medium">
                      <Minus className="h-3 w-3" />
                      {String(val || 'No')}
                    </span>
                  )}
                </div>
              );
            })}
          </div>

          {selectedFlags.length > 0 && (
            <div className="mt-3 p-3 rounded bg-slate-50 border border-slate-200 text-xs">
              <span className="font-bold text-slate-700">Selected Flags: </span>
              <span className="font-semibold text-slate-900">
                {selectedFlags.map((f) => f?.name || f?.value || f).filter(Boolean).join(', ')}
              </span>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default OrderProductionOverview;
