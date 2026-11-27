import React, { useState, useEffect, useRef } from 'react';
import { 
  getDiscountCodes, 
  createDiscountCode, 
  updateDiscountCode, 
  deleteDiscountCode,
  getDiscountSettings,
  updateDiscountSettings
} from '../services/admin.service';
import { Loader2, Search, Plus, MoreHorizontal, Edit2, Trash2, X } from 'lucide-react';
import ConfirmModal from '../components/common/ConfirmModal';
import { cn } from '@/lib/utils';
import { toast } from 'react-hot-toast';

const DiscountCodesPage = () => {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [search, setSearch] = useState('');
  
  // Create / Edit Form State
  const [form, setForm] = useState({ code: '', type: 'PERCENTAGE', value: 10, expiresAt: '', phoneNumber: '', maxUses: '' });
  const [saving, setSaving] = useState(false);
  
  // Edit Modal State
  const [editingCode, setEditingCode] = useState(null);
  const [editForm, setEditForm] = useState({ code: '', type: 'PERCENTAGE', value: 10, expiresAt: '', phoneNumber: '', maxUses: '' });
  
  // Delete Modal State
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, code: null });
  const [deleting, setDeleting] = useState(false);

  // Active Dropdown Action Menu State
  const [activeMenuId, setActiveMenuId] = useState(null);
  const menuRef = useRef(null);

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  // Global Discount Settings
  const [discountSettings, setDiscountSettings] = useState({
    isEnabled: true,
    disabledMessage: 'Rabatkoder er ikke længere gyldige, da priserne allerede er nedsat.'
  });
  const [savingSettings, setSavingSettings] = useState(false);

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  // Close dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (menuRef.current && !menuRef.current.contains(e.target)) {
        setActiveMenuId(null);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const load = () => {
    setLoading(true);
    Promise.all([
      getDiscountCodes().catch(() => []),
      getDiscountSettings().catch(() => null)
    ])
      .then(([codesData, settingsData]) => {
        if (codesData) setCodes(codesData);
        if (settingsData) {
          setDiscountSettings({
            isEnabled: settingsData.isEnabled !== false,
            disabledMessage: settingsData.disabledMessage || 'Rabatkoder er ikke længere gyldige, da priserne allerede er nedsat.'
          });
        }
      })
      .catch((err) => {
        console.error(err);
        toast.error('Failed to load discount codes');
      })
      .finally(() => setLoading(false));
  };

  const handleToggleDiscountEnabled = async (checked) => {
    const updated = { ...discountSettings, isEnabled: checked };
    setDiscountSettings(updated);
    setSavingSettings(true);
    try {
      await updateDiscountSettings(updated);
      toast.success(checked ? 'Rabatkoder er nu aktiveret' : 'Rabatkoder er nu deaktiveret');
    } catch (err) {
      toast.error('Kunne ikke gemme indstillinger');
      setDiscountSettings(prev => ({ ...prev, isEnabled: !checked }));
    } finally {
      setSavingSettings(false);
    }
  };

  const handleSaveDiscountSettings = async () => {
    setSavingSettings(true);
    try {
      await updateDiscountSettings(discountSettings);
      toast.success('Rabatkode-indstillinger er gemt');
    } catch (err) {
      toast.error('Kunne ikke gemme indstillinger');
    } finally {
      setSavingSettings(false);
    }
  };

  useEffect(() => { load(); }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await createDiscountCode(form);
      toast.success('Discount code created successfully');
      setShowForm(false);
      setForm({ code: '', type: 'PERCENTAGE', value: 10, expiresAt: '', phoneNumber: '', maxUses: '' });
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to create discount code.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartEdit = (c) => {
    setActiveMenuId(null);
    setEditingCode(c);
    const expDate = c.expiresAt ? new Date(c.expiresAt).toISOString().split('T')[0] : '';
    setEditForm({
      code: c.code,
      type: c.type || 'PERCENTAGE',
      value: c.value,
      expiresAt: expDate,
      phoneNumber: c.phoneNumber || '',
      maxUses: c.maxUses !== null && c.maxUses !== undefined ? c.maxUses : ''
    });
  };

  const handleSaveEdit = async (e) => {
    e.preventDefault();
    if (!editingCode) return;
    setSaving(true);
    try {
      await updateDiscountCode(editingCode.id, editForm);
      toast.success('Discount code updated successfully');
      setEditingCode(null);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to update discount code.');
    } finally {
      setSaving(false);
    }
  };

  const handleStartDelete = (c) => {
    setActiveMenuId(null);
    setDeleteModal({ isOpen: true, code: c });
  };

  const handleConfirmDelete = async () => {
    const c = deleteModal.code;
    if (!c) return;
    setDeleting(true);
    try {
      await deleteDiscountCode(c.id);
      toast.success(`Discount code "${c.code}" deleted successfully`);
      load();
    } catch (e) {
      toast.error(e.response?.data?.message || 'Failed to delete discount code');
    } finally {
      setDeleting(false);
      setDeleteModal({ isOpen: false, code: null });
    }
  };

  const filteredCodes = codes.filter(c => 
    c.code.toLowerCase().includes(search.toLowerCase()) || 
    (c.phoneNumber && c.phoneNumber.includes(search))
  );

  const totalItems = filteredCodes.length;
  const totalPages = Math.ceil(totalItems / pageSize) || 1;
  const startIndex = (currentPage - 1) * pageSize;
  const endIndex = Math.min(startIndex + pageSize, totalItems);
  const paginatedCodes = filteredCodes.slice(startIndex, startIndex + pageSize);

  if (loading && codes.length === 0) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  return (
    <div className="animate-in fade-in duration-500 max-w-[1400px] mx-auto pb-12">

      {/* Global Discount Codes Enable / Disable Setting */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 mb-6 shadow-sm">
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <h3 className="text-base font-bold text-slate-800">Global Rabatkoder Status</h3>
              <span className={cn(
                "px-2.5 py-0.5 rounded-full text-xs font-bold uppercase",
                discountSettings.isEnabled 
                  ? "bg-emerald-100 text-emerald-800" 
                  : "bg-red-100 text-red-800"
              )}>
                {discountSettings.isEnabled ? 'Aktiveret' : 'Deaktiveret'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              Styr om rabatkoder kan anvendes i checkout på tværs af hele webshoppen.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-xs font-bold text-slate-600">
              {discountSettings.isEnabled ? 'Rabatkoder Aktive' : 'Rabatkoder Slået Fra'}
            </span>
            <label className="relative inline-flex items-center cursor-pointer">
              <input 
                type="checkbox" 
                className="sr-only" 
                checked={discountSettings.isEnabled}
                onChange={(e) => handleToggleDiscountEnabled(e.target.checked)}
                disabled={savingSettings}
              />
              <div className={cn("w-11 h-6 bg-slate-200 rounded-full transition-colors", discountSettings.isEnabled && "bg-green-600")}>
                <div className={cn("w-5 h-5 bg-white rounded-full mt-0.5 ml-0.5 transition-transform shadow", discountSettings.isEnabled && "transform translate-x-5")}></div>
              </div>
            </label>
          </div>
        </div>

        {/* Custom Message input if Disabled */}
        {!discountSettings.isEnabled && (
          <div className="mt-4 pt-4 border-t border-slate-100 animate-in fade-in duration-200">
            <label className="block text-xs font-bold text-slate-700 mb-1.5">
              Besked der vises til kunden under checkout:
            </label>
            <div className="flex flex-col sm:flex-row gap-3">
              <input 
                type="text"
                value={discountSettings.disabledMessage}
                onChange={(e) => setDiscountSettings(prev => ({ ...prev, disabledMessage: e.target.value }))}
                placeholder="Rabatkoder er ikke længere gyldige, da priserne allerede er nedsat."
                className="flex-1 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:outline-none focus:border-blue-500 bg-white"
              />
              <button
                type="button"
                onClick={handleSaveDiscountSettings}
                disabled={savingSettings}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold rounded-lg transition-colors shadow-sm disabled:opacity-50 whitespace-nowrap"
              >
                {savingSettings ? 'Gemmer...' : 'Gem Besked'}
              </button>
            </div>
            <p className="text-[11px] text-slate-500 mt-1.5">
              Denne besked vises direkte ved rabatkode-feltet, og kunden kan ikke fortsætte før de rydder feltet.
            </p>
          </div>
        )}
      </div>
      
      {/* Top Controls */}
      <div className="flex flex-col md:flex-row justify-between items-center mb-6 gap-4">
        <div className="relative w-full md:w-[300px]">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
          <input
            type="text"
            placeholder="Search coupon code or phone..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
          />
        </div>
        <button 
          onClick={() => { setShowForm(!showForm); setEditingCode(null); }}
          className={cn(
            "flex items-center gap-2 text-white text-xs font-bold px-4 py-2.5 rounded shadow-sm transition-colors",
            showForm ? "bg-slate-500 hover:bg-slate-600" : "bg-[#7cb342] hover:bg-[#689f38]"
          )}
        >
          {showForm ? 'CANCEL' : <><Plus className="h-4 w-4" /> ADD COUPON</>}
        </button>
      </div>

      {/* Create Form */}
      {showForm && (
        <div className="bg-[#f0f4f8] p-6 rounded border border-slate-200 mb-6 animate-in slide-in-from-top-4 duration-300">
          <h3 className="text-sm font-bold text-slate-800 mb-4">Create New Coupon</h3>
          <form onSubmit={handleCreate} className="grid grid-cols-1 md:grid-cols-6 gap-4 items-end">
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Coupon Code</label>
              <input 
                placeholder="e.g. SUMMER25" 
                value={form.code} 
                onChange={e => setForm({ ...form, code: e.target.value.toUpperCase() })} 
                required 
                className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Discount Type</label>
              <select 
                value={form.type} 
                onChange={e => setForm({ ...form, type: e.target.value })} 
                className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white"
              >
                <option value="PERCENTAGE">Percentage (%)</option>
                <option value="FIXED">Fixed Amount</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Value</label>
              <input 
                type="number" 
                value={form.value} 
                onChange={e => setForm({ ...form, value: e.target.value })} 
                required 
                min="1"
                className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Max Uses (Limit)</label>
              <input 
                type="number" 
                placeholder="Unlimited"
                value={form.maxUses} 
                onChange={e => setForm({ ...form, maxUses: e.target.value })} 
                min="1"
                className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Expiry Date</label>
              <input 
                type="date" 
                value={form.expiresAt} 
                onChange={e => setForm({ ...form, expiresAt: e.target.value })} 
                required 
                className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white"
              />
            </div>
            <div>
              <button type="submit" disabled={saving} className="w-full bg-[#1e3a8a] text-white text-xs font-bold px-4 py-2.5 rounded shadow-sm hover:bg-blue-800 transition-colors flex items-center justify-center">
                {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'SAVE'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Edit Modal */}
      {editingCode && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in duration-200 overflow-hidden">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-lg flex flex-col max-h-[90vh] overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#fafafa] shrink-0">
              <h3 className="text-base font-bold text-slate-800 flex items-center gap-2">
                <Edit2 className="w-4 h-4 text-blue-600" /> Edit Coupon #{editingCode.id}
              </h3>
              <button 
                onClick={() => setEditingCode(null)} 
                className="text-slate-400 hover:text-slate-600 transition-colors p-1 rounded"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
              <div className="p-5 sm:p-6 space-y-4 overflow-y-auto custom-scrollbar flex-1">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Coupon Code</label>
                  <input 
                    type="text"
                    value={editForm.code} 
                    onChange={e => setEditForm({ ...editForm, code: e.target.value.toUpperCase() })} 
                    required 
                    className="w-full px-3 py-2 border border-slate-200 rounded text-sm font-mono font-bold focus:outline-none focus:border-blue-500"
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Discount Type</label>
                    <select 
                      value={editForm.type} 
                      onChange={e => setEditForm({ ...editForm, type: e.target.value })} 
                      className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white"
                    >
                      <option value="PERCENTAGE">Percentage (%)</option>
                      <option value="FIXED">Fixed Amount</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Value</label>
                    <input 
                      type="number" 
                      value={editForm.value} 
                      onChange={e => setEditForm({ ...editForm, value: e.target.value })} 
                      required 
                      min="1"
                      className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Max Uses (Limit)</label>
                    <input 
                      type="number" 
                      placeholder="Unlimited"
                      value={editForm.maxUses} 
                      onChange={e => setEditForm({ ...editForm, maxUses: e.target.value })} 
                      min="1"
                      className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-600 mb-1">Expiry Date</label>
                    <input 
                      type="date" 
                      value={editForm.expiresAt} 
                      onChange={e => setEditForm({ ...editForm, expiresAt: e.target.value })} 
                      required 
                      className="w-full px-3 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500"
                    />
                  </div>
                </div>
              </div>

              <div className="p-4 sm:p-5 border-t border-slate-100 flex items-center justify-end gap-3 shrink-0 bg-slate-50">
                <button 
                  type="button" 
                  onClick={() => setEditingCode(null)}
                  className="px-4 py-2 rounded text-sm font-bold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={saving}
                  className="flex items-center gap-2 bg-[#1e3a8a] text-white text-sm font-bold px-5 py-2 rounded shadow-sm hover:bg-blue-800 transition-colors disabled:opacity-50"
                >
                  {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Table Section */}
      <div className="bg-white rounded border border-slate-200 shadow-sm overflow-visible">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#fafafa] border-b border-slate-200">
            <tr>
              <th className="px-6 py-4 font-bold text-slate-500">Coupon ID</th>
              <th className="px-6 py-4 font-bold text-slate-500">Coupon Code</th>
              <th className="px-6 py-4 font-bold text-slate-500">Limit Used</th>
              <th className="px-6 py-4 font-bold text-slate-500">Used In Order</th>
              <th className="px-6 py-4 font-bold text-slate-500">Applied To</th>
              <th className="px-6 py-4 font-bold text-slate-500">Expiry Date</th>
              <th className="px-6 py-4 font-bold text-slate-500 w-16 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {paginatedCodes.length === 0 ? (
              <tr>
                <td colSpan="7" className="px-6 py-8 text-center text-slate-500 font-medium">No coupons found.</td>
              </tr>
            ) : (
              paginatedCodes.map((c) => {
                const usedCount = c.orders ? c.orders.length : (c.usedAt ? 1 : 0);
                const limitDisplay = c.maxUses !== null && c.maxUses !== undefined ? c.maxUses : (c.phoneNumber ? '1' : '∞');
                const isMenuOpen = activeMenuId === c.id;
                
                return (
                  <tr key={c.id} className="hover:bg-slate-50/50 transition-colors relative">
                    <td className="px-6 py-4 text-slate-700 font-medium">{c.id}</td>
                    <td className="px-6 py-4">
                      <span className="bg-[#f0f8f1] text-[#2d6a4f] px-2.5 py-1 rounded text-xs font-bold tracking-wide font-mono">
                        {c.code}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-slate-800 font-bold">
                       {usedCount} <span className="text-slate-400 font-normal ml-1">/ {limitDisplay}</span>
                    </td>
                    <td className="px-6 py-4 text-slate-700">{usedCount}</td>
                    <td className="px-6 py-4 text-slate-700">advance</td>
                    <td className="px-6 py-4">
                       <div className="flex flex-col">
                         <span className="text-slate-700">
                           {new Date(c.expiresAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                         </span>
                         <span className="text-[10px] text-slate-400 font-medium mt-0.5">12:00 AM</span>
                       </div>
                    </td>
                    <td className="px-6 py-4 text-center relative">
                      <button 
                        onClick={(e) => {
                          e.stopPropagation();
                          setActiveMenuId(isMenuOpen ? null : c.id);
                        }}
                        className={cn(
                          "p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded transition-colors",
                          isMenuOpen && "bg-slate-100 text-slate-700"
                        )}
                        title="Actions"
                      >
                        <MoreHorizontal className="h-4 w-4" />
                      </button>

                      {/* Dropdown Action Menu */}
                      {isMenuOpen && (
                        <div 
                          ref={menuRef}
                          className="absolute right-6 top-10 w-36 bg-white border border-slate-200 rounded-lg shadow-xl py-1 z-50 text-left animate-in fade-in zoom-in-95 duration-150"
                        >
                          <button
                            onClick={() => handleStartEdit(c)}
                            className="w-full px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-2 transition-colors"
                          >
                            <Edit2 className="h-3.5 w-3.5 text-blue-600" /> Edit
                          </button>
                          <button
                            onClick={() => handleStartDelete(c)}
                            className="w-full px-4 py-2 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center gap-2 transition-colors"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" /> Delete
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="mt-4 px-5 py-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row items-center justify-between gap-4 text-sm shrink-0">
        {/* Entries display limit selector */}
        <div className="flex items-center gap-2 text-slate-600">
          <span>Show</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(1);
            }}
            className="px-2 py-1 text-xs border border-slate-200 rounded focus:outline-none focus:border-blue-500 bg-white font-bold"
          >
            {[5, 10, 20, 50, 100].map(size => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
          <span>entries</span>
        </div>

        {/* Showing entries info */}
        <div className="text-slate-500 font-medium">
          {totalItems > 0 ? (
            <>
              Showing <span className="font-bold text-slate-800">{startIndex + 1}</span> to{' '}
              <span className="font-bold text-slate-800">{endIndex}</span> of{' '}
              <span className="font-bold text-slate-800">{totalItems}</span> coupons
            </>
          ) : (
            'No coupons to display'
          )}
        </div>

        {/* Pagination controls */}
        <div className="flex items-center gap-1">
          <button
            onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
            disabled={currentPage === 1}
            className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded text-xs font-bold hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:hover:bg-white disabled:cursor-not-allowed"
          >
            Previous
          </button>
          
          {/* Page numbers list */}
          {Array.from({ length: totalPages }, (_, i) => i + 1)
            .filter(page => {
              return page === 1 || page === totalPages || Math.abs(page - currentPage) <= 1;
            })
            .map((page, index, array) => {
              const showEllipsis = index > 0 && page - array[index - 1] > 1;
              return (
                <React.Fragment key={page}>
                  {showEllipsis && <span className="px-2 text-slate-400">...</span>}
                  <button
                    onClick={() => setCurrentPage(page)}
                    className={cn(
                      "px-3 py-1.5 rounded text-xs font-bold transition-all",
                      currentPage === page
                        ? "bg-blue-600 text-white shadow-sm"
                        : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                    )}
                  >
                    {page}
                  </button>
                </React.Fragment>
              );
            })}

          <button
            onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
            disabled={currentPage === totalPages}
            className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded text-xs font-bold hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:hover:bg-white disabled:cursor-not-allowed"
          >
            Next
          </button>
        </div>
      </div>

      {/* Delete Confirmation Modal */}
      <ConfirmModal
        isOpen={deleteModal.isOpen}
        title="Delete Coupon Code"
        message={`Are you sure you want to delete coupon code "${deleteModal.code?.code}"? Note: If this coupon has been used in completed orders, deletion will be prevented.`}
        confirmText="Yes, Delete Coupon"
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteModal({ isOpen: false, code: null })}
        isLoading={deleting}
        isDestructive={true}
      />
    </div>
  );
};

export default DiscountCodesPage;
