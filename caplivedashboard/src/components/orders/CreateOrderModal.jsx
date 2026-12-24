import React, { useState } from 'react';
import { X, Loader2, PlusCircle } from 'lucide-react';
import { createManualOrder } from '../../services/auth.service';
import toast from 'react-hot-toast';

const PROGRAMS = ['STX', 'HHX', 'HTX', 'HF', 'EUX', 'EUD', 'STU', 'Landmand', 'Sosuhjælper', 'Sosuassistent', 'Frisør', 'Kosmetolog', 'Pædagog', 'PAU', 'Ernæringsassistent', 'IB'];
const PACKAGES = ['standard', 'luksus', 'premium', 'basichue'];

const SCOPE_OPTIONS = [
  { value: 'full', label: 'Completely new cap (Helt ny hue)', desc: 'Fills all selected cap fields as a normal cap order' },
  { value: 'top_cover', label: 'New top cover only (Topbetræk)', desc: 'Maps all top cover fields into the Extra Cover Excel columns' },
  { value: 'cap_base', label: 'New cap base/bottom only (Huebund)', desc: 'Fills only base/bottom fields (Size, Band, Brim, Lining, Back/School Embroidery)' },
];

const INITIAL_OPTIONS = {
  STØRRELSE: { 'Vælg størrelse': '', 'Millimeter tilpasningssæt': '' },
  KOKARDE: { 'Roset farve': '', Type: '', Emblem: '', Kokarde: '' },
  BETRÆK: { Farve: '', Topkant: '', Kantbånd: '', Stjerner: '', 'Stjerner farve': '', Flagbånd: '' },
  UDDANNELSESBÅND: { Huebånd: '', Materiale: '', Hagerem: '', 'Knap farve': '', 'Broderi foran': '', 'Broderi farve': '', År: '' },
  BRODERI: { 'Navne broderi': '', Broderifarve: '', Skolebroderi: '', 'Skolebroderi farve': '', 'Top broderi': '', 'Top broderi farve': '' },
  SKYGGE: { Type: '', Materiale: '', Skyggebånd: '', Laserengravering: '', 'Skyggegravering Line 1': '', 'Skyggegravering Line 2': '', 'Skyggegravering Line 3': '' },
  FOER: { Svederem: '', Farve: '', Sløjfe: '', Foer: '', 'Satin Type': '', 'Silk Type': '', 'Svederem lasergravering': '', 'Svederemgravering Line 1': '', 'Svederemgravering Line 2': '', 'Svederemgravering Line 3': '' },
  EKSTRABETRÆK: { Farve: '', Topkant: '', Kantbånd: '', Stjerner: '', 'Stjerner farve': '', Flagbånd: '', 'Roset farve': '', Kokarde: '', Emblem: '', Type: '', 'Extra Top broderi': '', 'Extra Top broderi farve': '', Skolebroderi: '', 'Skolebroderi farve': '' },
  TILBEHØR: { Hueæske: '', Silkepude: '', Handsker: '' },
};

const CreateOrderModal = ({ isOpen, onClose, statuses = [], onCreated }) => {
  const [saving, setSaving] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [orderScope, setOrderScope] = useState('full');
  const [program, setProgram] = useState('STX');
  const [packageName, setPackageName] = useState('standard');
  const [statusId, setStatusId] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [totalPrice, setTotalPrice] = useState('0');
  const [custDetails, setCustDetails] = useState({
    firstName: '',
    lastName: '',
    phone: '',
    Skolenavn: '',
    address: '',
    postalCode: '',
    city: '',
    country: 'Denmark',
    notes: '',
  });
  const [options, setOptions] = useState(() => JSON.parse(JSON.stringify(INITIAL_OPTIONS)));

  if (!isOpen) return null;

  const setOpt = (cat, key, val) => {
    setOptions((prev) => ({
      ...prev,
      [cat]: { ...(prev[cat] || {}), [key]: val },
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!orderNumber.trim()) {
      toast.error('Please enter a custom order number or reference');
      return;
    }
    setSaving(true);
    try {
      const created = await createManualOrder({
        orderNumber: orderNumber.trim(),
        orderScope,
        program,
        packageName,
        statusId: statusId || undefined,
        customerEmail: customerEmail.trim(),
        totalPrice: parseFloat(totalPrice) || 0,
        customerDetails: custDetails,
        selectedOptions: options,
      });
      toast.success(`Order #${created.orderNumber} created`);
      onCreated?.(created);
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to create order');
    } finally {
      setSaving(false);
    }
  };

  const visibleCategories =
    orderScope === 'top_cover'
      ? ['EKSTRABETRÆK']
      : orderScope === 'cap_base'
        ? ['STØRRELSE', 'UDDANNELSESBÅND', 'SKYGGE', 'FOER', 'BRODERI']
        : ['STØRRELSE', 'KOKARDE', 'BETRÆK', 'UDDANNELSESBÅND', 'BRODERI', 'SKYGGE', 'FOER', 'TILBEHØR'];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Create New / Replacement Order</h2>
            <p className="text-xs text-slate-500">Create a manual or replacement order for manufacturer Excel export.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 rounded">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Scope Selector */}
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 mb-2">
              What are you ordering?
            </label>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {SCOPE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setOrderScope(opt.value)}
                  className={`text-left p-3 rounded border transition-all ${
                    orderScope === opt.value
                      ? 'border-blue-600 bg-blue-50/70 ring-2 ring-blue-500/20'
                      : 'border-slate-200 hover:border-slate-300 bg-white'
                  }`}
                >
                  <div className="text-xs font-bold text-slate-900">{opt.label}</div>
                  <div className="text-[11px] text-slate-500 mt-1">{opt.desc}</div>
                </button>
              ))}
            </div>
          </div>

          {/* Order Info */}
          <div className="bg-slate-50 border border-slate-200 rounded p-4 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Custom Order Number / Name *</label>
              <input
                type="text"
                placeholder="e.g. 10452-R1 or Customer Ref"
                value={orderNumber}
                onChange={(e) => setOrderNumber(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm bg-white"
                required
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Program</label>
              <select
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm bg-white"
              >
                {PROGRAMS.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Package</label>
              <select
                value={packageName}
                onChange={(e) => setPackageName(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm bg-white"
              >
                {PACKAGES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Initial Status</label>
              <select
                value={statusId}
                onChange={(e) => setStatusId(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm bg-white"
              >
                <option value="">Default Status</option>
                {statuses.filter((s) => s.isActive).map((s) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Email</label>
              <input
                type="email"
                placeholder="customer@example.com"
                value={customerEmail}
                onChange={(e) => setCustomerEmail(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">Total Price (DKK)</label>
              <input
                type="number"
                step="0.01"
                value={totalPrice}
                onChange={(e) => setTotalPrice(e.target.value)}
                className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm bg-white"
              />
            </div>
          </div>

          {/* Customer / Reference Info */}
          <div className="bg-slate-50 border border-slate-200 rounded p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">Customer / Delivery Info (Optional)</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {[
                { key: 'firstName', label: 'First Name' },
                { key: 'lastName', label: 'Last Name' },
                { key: 'phone', label: 'Phone' },
                { key: 'Skolenavn', label: 'School' },
                { key: 'address', label: 'Address' },
                { key: 'postalCode', label: 'Postal Code' },
                { key: 'city', label: 'City' },
                { key: 'notes', label: 'Notes' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={custDetails[f.key] || ''}
                    onChange={(e) => setCustDetails((prev) => ({ ...prev, [f.key]: e.target.value }))}
                    className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Scope-Filtered Cap Fields */}
          <div className="space-y-4">
            {visibleCategories.map((cat) => {
              const catFields = Object.keys(options[cat] || {}).filter((k) => {
                if (orderScope === 'cap_base' && cat === 'BRODERI' && (k === 'Top broderi' || k === 'Top broderi farve')) {
                  return false;
                }
                return true;
              });
              return (
                <div key={cat} className="border border-slate-200 rounded p-4">
                  <h4 className="text-xs font-bold text-slate-800 uppercase mb-3">
                    {cat === 'EKSTRABETRÆK' && orderScope === 'top_cover'
                      ? 'TOP COVER DETAILS (Mapped to Extra Cover Excel Columns)'
                      : cat}
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {catFields.map((fieldKey) => (
                      <div key={fieldKey}>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">{fieldKey}</label>
                        <input
                          type="text"
                          value={options[cat]?.[fieldKey] || ''}
                          onChange={(e) => setOpt(cat, fieldKey, e.target.value)}
                          className="w-full px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                          placeholder="Leave blank if unused"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-200">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded border border-slate-300 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold disabled:opacity-50"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <PlusCircle className="h-4 w-4" />}
              <span>Create Order</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default CreateOrderModal;
