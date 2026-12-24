import React, { useState, useEffect } from 'react';
import { X, Save, Loader2, Plus } from 'lucide-react';
import { updateOrder } from '../../services/auth.service';
import toast from 'react-hot-toast';

const CATEGORY_ORDER = [
  'KOKARDE',
  'UDDANNELSESBÅND',
  'BRODERI',
  'BETRÆK',
  'SKYGGE',
  'FOER',
  'EKSTRABETRÆK',
  'TILBEHØR',
  'STØRRELSE',
];

const EditOrderModal = ({ isOpen, onClose, order, onSaved }) => {
  const [saving, setSaving] = useState(false);
  const [orderNumber, setOrderNumber] = useState('');
  const [program, setProgram] = useState('');
  const [packageName, setPackageName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [totalPrice, setTotalPrice] = useState('');
  const [custDetails, setCustDetails] = useState({});
  const [options, setOptions] = useState({});
  const [newFieldCat, setNewFieldCat] = useState('');
  const [newFieldKey, setNewFieldKey] = useState('');
  const [newFieldVal, setNewFieldVal] = useState('');

  useEffect(() => {
    if (!order || !isOpen) return;
    setOrderNumber(order.orderNumber || '');
    setProgram(order.program || '');
    setPackageName(order.packageName || '');
    setCustomerEmail(order.customerEmail || '');
    setTotalPrice(order.totalPrice !== undefined && order.totalPrice !== null ? String(order.totalPrice) : '0');

    let parsedCust = order.customerDetails;
    if (typeof parsedCust === 'string') {
      try { parsedCust = JSON.parse(parsedCust); } catch { parsedCust = {}; }
    }
    setCustDetails(parsedCust && typeof parsedCust === 'object' ? { ...parsedCust } : {});

    let parsedOpts = order.selectedOptions;
    if (typeof parsedOpts === 'string') {
      try { parsedOpts = JSON.parse(parsedOpts); } catch { parsedOpts = {}; }
    }
    setOptions(parsedOpts && typeof parsedOpts === 'object' ? JSON.parse(JSON.stringify(parsedOpts)) : {});
  }, [order, isOpen]);

  if (!isOpen || !order) return null;

  const handleCustChange = (key, val) => {
    setCustDetails((prev) => ({ ...prev, [key]: val }));
  };

  const getOptionDisplayValue = (val) => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') return String(val);
    if (Array.isArray(val)) {
      return val.map((v) => (typeof v === 'object' && v !== null ? (v.name || v.value || '') : String(v))).join(', ');
    }
    if (typeof val === 'object') return val.name || val.value || val.label || '';
    return '';
  };

  const handleOptionChange = (catKey, fieldKey, nextStr) => {
    setOptions((prev) => {
      const cat = { ...(prev[catKey] || {}) };
      const existing = cat[fieldKey];
      if (existing && typeof existing === 'object' && !Array.isArray(existing)) {
        cat[fieldKey] = { ...existing, name: nextStr, value: nextStr };
      } else {
        cat[fieldKey] = nextStr;
      }
      return { ...prev, [catKey]: cat };
    });
  };

  const handleAddField = () => {
    if (!newFieldCat || !newFieldKey.trim()) return;
    setOptions((prev) => ({
      ...prev,
      [newFieldCat]: {
        ...(prev[newFieldCat] || {}),
        [newFieldKey.trim()]: newFieldVal,
      },
    }));
    setNewFieldKey('');
    setNewFieldVal('');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await updateOrder(order.id, {
        orderNumber: orderNumber.trim(),
        program: program.trim(),
        packageName: packageName.trim(),
        customerEmail: customerEmail.trim(),
        totalPrice: parseFloat(totalPrice) || 0,
        customerDetails: custDetails,
        selectedOptions: options,
      });
      toast.success('Order updated successfully. Excel export will use these updated details.');
      onSaved?.();
      onClose();
    } catch (err) {
      toast.error(err.response?.data?.message || 'Failed to update order');
    } finally {
      setSaving(false);
    }
  };

  const orderedCategories = [
    ...CATEGORY_ORDER.filter((c) => options[c] !== undefined),
    ...Object.keys(options).filter((c) => !CATEGORY_ORDER.includes(c)),
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="bg-white rounded-lg shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div>
            <h2 className="text-lg font-bold text-slate-900">Edit Order #{order.orderNumber}</h2>
            <p className="text-xs text-slate-500">All changes are saved directly to the order and automatically used in manufacturer Excel exports.</p>
          </div>
          <button type="button" onClick={onClose} className="p-1.5 text-slate-400 hover:text-slate-700 rounded">
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* General Order Info */}
          <div className="bg-slate-50 border border-slate-200 rounded p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">Order Metadata</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Order Number</label>
                <input
                  type="text"
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Program</label>
                <input
                  type="text"
                  value={program}
                  onChange={(e) => setProgram(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Package</label>
                <input
                  type="text"
                  value={packageName}
                  onChange={(e) => setPackageName(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Customer Email</label>
                <input
                  type="email"
                  value={customerEmail}
                  onChange={(e) => setCustomerEmail(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Total Price (DKK)</label>
                <input
                  type="number"
                  step="0.01"
                  value={totalPrice}
                  onChange={(e) => setTotalPrice(e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>
            </div>
          </div>

          {/* Customer & Shipping Details */}
          <div className="bg-slate-50 border border-slate-200 rounded p-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600 mb-3">Customer &amp; Delivery Details</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
              {[
                { key: 'firstName', label: 'First Name' },
                { key: 'lastName', label: 'Last Name' },
                { key: 'phone', label: 'Phone' },
                { key: 'Skolenavn', label: 'School Name' },
                { key: 'address', label: 'Street Address' },
                { key: 'postalCode', label: 'Postal Code' },
                { key: 'city', label: 'City' },
                { key: 'country', label: 'Country' },
                { key: 'parcelShopId', label: 'GLS Pakkeshop ID' },
              ].map((f) => (
                <div key={f.key}>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">{f.label}</label>
                  <input
                    type="text"
                    value={custDetails[f.key] || ''}
                    onChange={(e) => handleCustChange(f.key, e.target.value)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                  />
                </div>
              ))}
              <div className="sm:col-span-2 md:col-span-3">
                <label className="block text-xs font-semibold text-slate-700 mb-1">Order Notes</label>
                <input
                  type="text"
                  value={custDetails.notes || ''}
                  onChange={(e) => handleCustChange('notes', e.target.value)}
                  className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                />
              </div>
            </div>
          </div>

          {/* Cap Configuration Options */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-600">Cap Configuration Details</h3>
            </div>

            {orderedCategories.map((catKey) => {
              const catObj = options[catKey];
              if (!catObj || typeof catObj !== 'object') return null;
              const entries = Object.entries(catObj).filter(
                ([k, v]) =>
                  k !== 'Indvendigt foer billede' &&
                  k !== 'Indvendigt foer billede layout' &&
                  k !== 'selectedFlags' &&
                  !(typeof v === 'string' && v.startsWith('data:image'))
              );
              if (entries.length === 0) return null;

              return (
                <div key={catKey} className="border border-slate-200 rounded p-4">
                  <h4 className="text-xs font-bold text-slate-800 uppercase mb-3">{catKey}</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
                    {entries.map(([fieldKey, fieldVal]) => (
                      <div key={fieldKey}>
                        <label className="block text-xs font-semibold text-slate-600 mb-1">{fieldKey}</label>
                        <input
                          type="text"
                          value={getOptionDisplayValue(fieldVal)}
                          onChange={(e) => handleOptionChange(catKey, fieldKey, e.target.value)}
                          className="w-full px-3 py-1.5 border border-slate-300 rounded text-sm"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            {/* Add missing field helper */}
            <div className="border border-dashed border-slate-300 rounded p-3 bg-slate-50/70">
              <p className="text-xs font-bold text-slate-600 mb-2">Add / Set Any Cap Field</p>
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={newFieldCat}
                  onChange={(e) => setNewFieldCat(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                >
                  <option value="">Select category...</option>
                  {CATEGORY_ORDER.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Field name (e.g. Navne broderi)"
                  value={newFieldKey}
                  onChange={(e) => setNewFieldKey(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                />
                <input
                  type="text"
                  placeholder="Value"
                  value={newFieldVal}
                  onChange={(e) => setNewFieldVal(e.target.value)}
                  className="px-2.5 py-1.5 border border-slate-300 rounded text-xs bg-white"
                />
                <button
                  type="button"
                  onClick={handleAddField}
                  className="inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded bg-slate-800 text-white text-xs font-bold hover:bg-slate-700"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Field
                </button>
              </div>
            </div>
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
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>Save Changes</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default EditOrderModal;
