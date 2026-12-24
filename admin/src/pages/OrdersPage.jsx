import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { getOrders, deleteOrder, updateOrder, bulkUpdateOrderStatus, bulkDeleteOrders } from '../services/auth.service';
import { getOrderStatuses } from '../services/admin.service';
import { Search, Loader2, Filter, RefreshCw, Trash2, Edit2, Eye, X, Layers, PlusCircle } from 'lucide-react';
import { cn } from '@/lib/utils';
import toast from 'react-hot-toast';
import ConfirmModal from '../components/common/ConfirmModal';
import CreateOrderModal from '../components/orders/CreateOrderModal';

const OrdersPage = () => {
  const [data, setData] = useState({ orders: [], pagination: {} });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(100);
  const [sortBy, setSortBy] = useState('createdAt');
  const [order, setOrder] = useState('desc');
  const [debounceSearch, setDebounceSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [installmentFilter, setInstallmentFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('all'); // 'all' | 'today' | 'month' | 'custom'
  const [customDates, setCustomDates] = useState({ startDate: '', endDate: '' });
  const [statuses, setStatuses] = useState([]);
  const navigate = useNavigate();

  // Single order modals state
  const [deleteModal, setDeleteModal] = useState({ isOpen: false, orderId: null });
  const [editModal, setEditModal] = useState({ isOpen: false, order: null });
  const [createOrderModalOpen, setCreateOrderModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Bulk actions state
  const [selectedOrderIds, setSelectedOrderIds] = useState([]);
  const [bulkStatusModalOpen, setBulkStatusModalOpen] = useState(false);
  const [bulkDeleteModalOpen, setBulkDeleteModalOpen] = useState(false);
  const [selectedBulkStatusId, setSelectedBulkStatusId] = useState('');
  const [isBulkUpdating, setIsBulkUpdating] = useState(false);
  const [isBulkDeleting, setIsBulkDeleting] = useState(false);

  useEffect(() => {
    getOrderStatuses().then(res => {
      setStatuses(res);
    }).catch(console.error);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => setDebounceSearch(search), 500);
    return () => clearTimeout(timer);
  }, [search]);

  const fetchOrders = async () => {
    setLoading(true);
    try {
      const response = await getOrders({
        page,
        search: debounceSearch,
        sortBy,
        order,
        limit,
        statusId: statusFilter || 'all',
        installment: installmentFilter,
        dateFilter,
        startDate: customDates.startDate,
        endDate: customDates.endDate,
      });
      setData(response);
    } catch (error) {
      console.error('Failed to fetch orders:', error);
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  // Reset page when search, filter or limit changes
  useEffect(() => {
    setPage(1);
    setSelectedOrderIds([]);
  }, [debounceSearch, installmentFilter, dateFilter, customDates.startDate, customDates.endDate, limit]);

  useEffect(() => {
    fetchOrders();
  }, [page, statusFilter, debounceSearch, sortBy, order, installmentFilter, limit, dateFilter, customDates.startDate, customDates.endDate]);

  const handleSort = (field) => {
    if (sortBy === field) {
      setOrder(order === 'asc' ? 'desc' : 'asc');
    } else {
      setSortBy(field);
      setOrder('desc');
    }
  };

  const handleDelete = async () => {
    setIsDeleting(true);
    try {
      await deleteOrder(deleteModal.orderId);
      toast.success('Order deleted successfully');
      setSelectedOrderIds(prev => prev.filter(id => id !== deleteModal.orderId));
      fetchOrders();
    } catch (error) {
      toast.error('Failed to delete order');
    } finally {
      setIsDeleting(false);
      setDeleteModal({ isOpen: false, orderId: null });
    }
  };

  const handleUpdate = async (e) => {
    e.preventDefault();
    setIsUpdating(true);
    try {
      await updateOrder(editModal.order.id, {
        customerEmail: editModal.order.customerEmail,
        totalPrice: editModal.order.totalPrice,
        statusId: editModal.order.statusId,
      });
      toast.success('Order updated successfully');
      fetchOrders();
      setEditModal({ isOpen: false, order: null });
    } catch (error) {
      toast.error('Failed to update order');
    } finally {
      setIsUpdating(false);
    }
  };

  const handleStatusFilterChange = (newStatus) => {
    setStatusFilter(newStatus);
    setPage(1);
    setSelectedOrderIds([]);
  };

  const displayedOrders = data.orders || [];

  const selectedStatus = statuses.find(s => String(s.id) === String(statusFilter));

  // Bulk Selection Helpers
  const isAllPageSelected = displayedOrders.length > 0 && displayedOrders.every(o => selectedOrderIds.includes(o.id));
  const isSomePageSelected = displayedOrders.some(o => selectedOrderIds.includes(o.id)) && !isAllPageSelected;

  const handleSelectAllPage = () => {
    if (isAllPageSelected) {
      const pageIds = displayedOrders.map(o => o.id);
      setSelectedOrderIds(prev => prev.filter(id => !pageIds.includes(id)));
    } else {
      const pageIds = displayedOrders.map(o => o.id);
      setSelectedOrderIds(prev => Array.from(new Set([...prev, ...pageIds])));
    }
  };

  const handleSelectOrder = (orderId) => {
    setSelectedOrderIds(prev => 
      prev.includes(orderId) ? prev.filter(id => id !== orderId) : [...prev, orderId]
    );
  };

  const handleBulkStatusChange = async () => {
    if (!selectedBulkStatusId || selectedOrderIds.length === 0) return;
    setIsBulkUpdating(true);
    try {
      const res = await bulkUpdateOrderStatus(selectedOrderIds, selectedBulkStatusId);
      toast.success(res.message || `Successfully updated ${selectedOrderIds.length} orders`);
      setSelectedOrderIds([]);
      setSelectedBulkStatusId('');
      setBulkStatusModalOpen(false);
      fetchOrders();
    } catch (error) {
      console.error('Bulk status update error:', error);
      toast.error(error?.response?.data?.message || 'Failed to update order status');
    } finally {
      setIsBulkUpdating(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedOrderIds.length === 0) return;
    setIsBulkDeleting(true);
    try {
      const res = await bulkDeleteOrders(selectedOrderIds);
      toast.success(res.message || `Successfully deleted ${selectedOrderIds.length} orders`);
      setSelectedOrderIds([]);
      setBulkDeleteModalOpen(false);
      fetchOrders();
    } catch (error) {
      console.error('Bulk delete error:', error);
      toast.error(error?.response?.data?.message || 'Failed to delete orders');
    } finally {
      setIsBulkDeleting(false);
    }
  };

  if (loading && !data.orders.length) {
    return (
      <div className="flex h-[50vh] items-center justify-center">
        <Loader2 className="h-8 w-8 text-blue-600 animate-spin" />
      </div>
    );
  }

  const selectedStatusName = statuses.find(s => String(s.id) === String(selectedBulkStatusId))?.name || '';

  return (
    <div className="animate-in fade-in duration-500 max-w-[1400px] mx-auto pb-12">
      
      {/* Dynamic Status Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-200 mb-6 bg-slate-50/70 p-1.5 rounded-lg border border-slate-200/80 overflow-x-auto custom-scrollbar">
        <button
          type="button"
          onClick={() => handleStatusFilterChange('all')}
          className={cn(
            "flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-bold rounded-md transition-all cursor-pointer whitespace-nowrap shrink-0",
            statusFilter === 'all'
              ? "bg-white text-slate-900 shadow-sm border border-slate-200"
              : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
          )}
        >
          <Layers className="w-4 h-4 text-slate-500" />
          <span>All Orders</span>
          <span className={cn(
            "px-2 py-0.5 text-[11px] rounded-full font-extrabold ml-1",
            statusFilter === 'all' ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-700"
          )}>
            {data.totalAllOrders !== undefined ? data.totalAllOrders : (statusFilter === 'all' ? (data.pagination?.totalCount || 0) : (data.orders?.length || 0))}
          </span>
        </button>

        {statuses.filter(s => s.isActive).map(s => {
          const count = data.statusCounts?.[s.id] ?? 0;
          const isSelected = String(statusFilter) === String(s.id);
          const statusColor = s.color || '#6366f1';

          return (
            <button
              key={s.id}
              type="button"
              onClick={() => handleStatusFilterChange(String(s.id))}
              className={cn(
                "flex items-center gap-2 px-3.5 py-2 text-xs sm:text-sm font-bold rounded-md transition-all cursor-pointer whitespace-nowrap shrink-0",
                isSelected
                  ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                  : "text-slate-600 hover:text-slate-900 hover:bg-white/60"
              )}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: statusColor }}
              />
              <span>{s.name}</span>
              <span
                className={cn(
                  "px-2 py-0.5 text-[11px] rounded-full font-extrabold ml-1 transition-colors",
                  isSelected ? "text-white" : "bg-slate-200 text-slate-700"
                )}
                style={{ backgroundColor: isSelected ? statusColor : undefined }}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Top Controls */}
      <div className="flex flex-col gap-4 mb-6">
        <div className="flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="relative w-full md:w-[280px]">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              placeholder="Search orders..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500"
            />
          </div>
          
          <div className="flex items-center gap-2.5 w-full md:w-auto flex-wrap">
              <button
                type="button"
                onClick={() => setCreateOrderModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Create Order</span>
              </button>

              {/* Date Filter Tabs */}
              <div className="flex items-center bg-slate-100 border border-slate-200 rounded p-1 text-xs max-w-full overflow-x-auto custom-scrollbar">
                <button
                  type="button"
                  onClick={() => setDateFilter('all')}
                  className={`px-2.5 py-1 rounded font-semibold transition-all whitespace-nowrap ${
                    dateFilter === 'all'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  All
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilter('today')}
                  className={`px-2.5 py-1 rounded font-semibold transition-all whitespace-nowrap ${
                    dateFilter === 'today'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilter('month')}
                  className={`px-2.5 py-1 rounded font-semibold transition-all whitespace-nowrap ${
                    dateFilter === 'month'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Month
                </button>
                <button
                  type="button"
                  onClick={() => setDateFilter('custom')}
                  className={`px-2.5 py-1 rounded font-semibold transition-all whitespace-nowrap ${
                    dateFilter === 'custom'
                      ? 'bg-white text-slate-900 shadow-sm'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Custom
                </button>
              </div>

              {dateFilter === 'custom' && (
                <div className="flex items-center gap-1.5 bg-white border border-slate-200 rounded px-2 py-1 text-xs shadow-sm flex-wrap max-w-full">
                  <input
                    type="date"
                    value={customDates.startDate}
                    onChange={(e) => setCustomDates(prev => ({ ...prev, startDate: e.target.value }))}
                    className="border border-slate-200 rounded px-1.5 py-0.5 text-slate-700 outline-none focus:border-blue-500"
                  />
                  <span className="text-slate-400 font-medium">to</span>
                  <input
                    type="date"
                    value={customDates.endDate}
                    onChange={(e) => setCustomDates(prev => ({ ...prev, endDate: e.target.value }))}
                    className="border border-slate-200 rounded px-1.5 py-0.5 text-slate-700 outline-none focus:border-blue-500"
                  />
                </div>
              )}

              <div className="relative w-full sm:w-auto">
                <Filter className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="w-full sm:w-40 pl-9 pr-4 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white cursor-pointer"
                >
                  <option value="all">All Statuses</option>
                  {statuses.filter(s => s.isActive).map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              
              <div className="relative w-full sm:w-auto">
                <Filter className="absolute left-3 top-2.5 h-4 w-4 text-slate-400 pointer-events-none" />
                <select
                  value={installmentFilter}
                  onChange={(e) => setInstallmentFilter(e.target.value)}
                  className="w-full sm:w-40 pl-9 pr-4 py-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white cursor-pointer"
                >
                  <option value="all">All Payment Types</option>
                  <option value="yes">Installments</option>
                  <option value="no">Full Payment</option>
                </select>
              </div>

              <button 
                onClick={fetchOrders}
                className={cn("flex items-center justify-center bg-slate-100 hover:bg-slate-200 text-slate-700 h-9 w-9 rounded border border-slate-200 transition-colors shrink-0 cursor-pointer", loading && "opacity-50")}
                title="Refresh orders"
              >
                <RefreshCw className={cn("h-4 w-4", loading && "animate-spin")} />
              </button>
          </div>
        </div>
      </div>

      {/* Bulk Action Toolbar */}
      {selectedOrderIds.length > 0 && (
        <div className="mb-4 p-3 bg-slate-900 text-white rounded-lg flex flex-wrap items-center justify-between gap-3 shadow-md animate-in slide-in-from-top-2">
          <div className="flex items-center gap-2">
            <span className="bg-blue-600 text-xs px-2.5 py-1 rounded-full font-bold">
              {selectedOrderIds.length} Selected
            </span>
            <span className="text-xs text-slate-300 font-medium">orders chosen for bulk actions</span>
          </div>
          <div className="flex items-center gap-2 flex-wrap">
            <select
              value={selectedBulkStatusId}
              onChange={(e) => setSelectedBulkStatusId(e.target.value)}
              className="bg-slate-800 text-white text-xs border border-slate-700 rounded px-3 py-1.5 focus:outline-none focus:border-blue-500 cursor-pointer"
            >
              <option value="">-- Change Status To --</option>
              {statuses.filter(s => s.isActive).map(s => (
                <option key={s.id} value={s.id}>{s.name}</option>
              ))}
            </select>
            <button
              type="button"
              disabled={!selectedBulkStatusId}
              onClick={() => setBulkStatusModalOpen(true)}
              className="bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-xs font-bold px-3 py-1.5 rounded transition-colors"
            >
              Apply Status
            </button>
            <button
              type="button"
              onClick={() => setBulkDeleteModalOpen(true)}
              className="bg-red-600 hover:bg-red-700 text-white text-xs font-bold px-3 py-1.5 rounded transition-colors"
            >
              Delete Selected
            </button>
            <button
              type="button"
              onClick={() => setSelectedOrderIds([])}
              className="text-slate-400 hover:text-white text-xs font-medium px-2 py-1 transition-colors"
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* Table Section */}
      <div className="bg-white rounded border border-slate-200 overflow-x-auto relative shadow-xs">
        {loading && (
           <div className="absolute top-0 left-0 right-0 h-1 bg-blue-100 overflow-hidden z-20">
             <div className="h-full bg-blue-500 animate-pulse w-1/3 rounded-r-full"></div>
           </div>
        )}
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-[#fafafa] border-b border-slate-200">
            <tr>
              <th className="px-4 py-4 w-10 text-center">
                <input
                  type="checkbox"
                  checked={isAllPageSelected}
                  ref={el => { if (el) el.indeterminate = isSomePageSelected; }}
                  onChange={handleSelectAllPage}
                  className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                />
              </th>
              <th className="px-6 py-4 font-bold text-slate-500 cursor-pointer hover:text-blue-600" onClick={() => handleSort('orderNumber')}>
                Order # {sortBy === 'orderNumber' && (order === 'asc' ? '↑' : '↓')}
              </th>
              <th className="px-6 py-4 font-bold text-slate-500">Date</th>
              <th className="px-6 py-4 font-bold text-slate-500">Customer Details</th>
              <th className="px-6 py-4 font-bold text-slate-500">Current Status</th>
              <th className="px-6 py-4 font-bold text-slate-500 text-right cursor-pointer hover:text-blue-600" onClick={() => handleSort('totalPrice')}>
                Total Amount {sortBy === 'totalPrice' && (order === 'asc' ? '↑' : '↓')}
              </th>
              <th className="px-6 py-4 font-bold text-slate-500 w-12 text-center">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {displayedOrders.length === 0 && !loading ? (
              <tr>
                <td colSpan="7" className="px-6 py-12 text-center text-slate-500 font-medium">
                  <div className="flex flex-col items-center justify-center gap-2">
                    <p className="font-bold text-slate-700">No orders found for this status.</p>
                    <p className="text-xs text-slate-400">
                      {selectedStatus ? `Currently no orders are in status "${selectedStatus.name}".` : 'Try selecting another status tab or clear filters.'}
                    </p>
                  </div>
                </td>
              </tr>
            ) : (
              displayedOrders.map((order) => (
                <tr key={order.id} className={cn("hover:bg-slate-50/70 transition-colors", selectedOrderIds.includes(order.id) && "bg-blue-50/40")}>
                  <td className="px-4 py-4 text-center">
                    <input
                      type="checkbox"
                      checked={selectedOrderIds.includes(order.id)}
                      onChange={() => handleSelectOrder(order.id)}
                      className="w-4 h-4 text-blue-600 rounded border-slate-300 focus:ring-blue-500 cursor-pointer"
                    />
                  </td>
                  <td className="px-6 py-4 font-bold text-slate-700">
                    <div className="flex items-center gap-2">
                      <span>{order.orderNumber}</span>
                      {order.installmentDetails && (
                        <span className="bg-emerald-100 text-emerald-700 text-[9px] px-2 py-0.5 rounded uppercase tracking-wider font-bold">
                          Installment
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    {new Date(order.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-bold text-slate-700">{order.customerEmail}</span>
                      <span className="text-xs text-slate-400">ID: {order.id}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span
                      className="px-2.5 py-1 rounded text-xs font-bold tracking-wide"
                      style={{
                        backgroundColor: `${order.orderStatus?.color || '#6366f1'}15`,
                        color: order.orderStatus?.color || '#6366f1',
                      }}
                    >
                      {order.orderStatus?.name || order.status?.replace(/_/g, ' ') || 'Unknown'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-right">
                    <div className="flex flex-col items-end gap-1">
                      <span className="font-bold text-slate-800">
                        {new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(order.totalPrice)} kr.
                      </span>
                      {order.installmentPlanId && (
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-indigo-100 text-indigo-700 tracking-wide">
                          AFDRAG
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-center flex items-center justify-center gap-2">
                    <button 
                      className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded transition-colors cursor-pointer"
                      title="View"
                      onClick={() => navigate(`/dashboard/orders/${order.id}`)}
                    >
                      <Eye className="w-4 h-4" />
                    </button>
                    <button 
                      className="p-1.5 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded transition-colors cursor-pointer"
                      title="Edit"
                      onClick={() => setEditModal({ isOpen: true, order })}
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button 
                      className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded transition-colors cursor-pointer"
                      title="Delete"
                      onClick={() => setDeleteModal({ isOpen: true, orderId: order.id })}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      <div className="mt-4 px-5 py-4 bg-slate-50 border border-slate-200 rounded-lg flex flex-col sm:flex-row items-center justify-between gap-4 text-sm shrink-0">
        {/* Entries display limit selector */}
        <div className="flex items-center gap-2 text-slate-600 text-xs sm:text-sm">
          <span>Show</span>
          <select
            value={limit}
            onChange={(e) => {
              setLimit(Number(e.target.value));
              setPage(1);
            }}
            className="px-2 py-1 text-xs border border-slate-200 rounded focus:outline-none focus:border-blue-500 bg-white font-bold"
          >
            {[25, 50, 100, 200].map(size => (
              <option key={size} value={size}>{size}</option>
            ))}
          </select>
          <span>entries</span>
        </div>

        {/* Showing entries info */}
        <div className="text-slate-500 font-medium text-xs sm:text-sm">
          {(data.pagination?.totalCount || 0) > 0 ? (
            <>
              Showing <span className="font-bold text-slate-800">{((page - 1) * limit) + 1}</span> to{' '}
              <span className="font-bold text-slate-800">{Math.min(page * limit, data.pagination.totalCount || 0)}</span> of{' '}
              <span className="font-bold text-slate-800">{data.pagination.totalCount || 0}</span> orders
              {statusFilter !== 'all' && selectedStatus && (
                <span className="text-slate-400 ml-1 font-normal">in &ldquo;{selectedStatus.name}&rdquo;</span>
              )}
            </>
          ) : (
            'No orders to display'
          )}
        </div>

        {/* Pagination controls */}
        {data.pagination?.totalPages > 1 && (
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage(prev => Math.max(prev - 1, 1))}
              disabled={page === 1}
              className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded text-xs font-bold hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:hover:bg-white disabled:cursor-not-allowed"
            >
              Previous
            </button>
            
            {/* Page numbers list */}
            {Array.from({ length: data.pagination.totalPages }, (_, i) => i + 1)
              .filter(p => {
                return p === 1 || p === data.pagination.totalPages || Math.abs(p - page) <= 1;
              })
              .map((p, index, array) => {
                const showEllipsis = index > 0 && p - array[index - 1] > 1;
                return (
                  <React.Fragment key={p}>
                    {showEllipsis && <span className="px-2 text-slate-400">...</span>}
                    <button
                      onClick={() => setPage(p)}
                      className={cn(
                        "px-3 py-1.5 rounded text-xs font-bold transition-all",
                        page === p
                          ? "bg-blue-600 text-white shadow-sm"
                          : "bg-white border border-slate-200 text-slate-600 hover:bg-slate-50"
                      )}
                    >
                      {p}
                    </button>
                  </React.Fragment>
                );
              })}

            <button
              onClick={() => setPage(prev => Math.min(prev + 1, data.pagination.totalPages))}
              disabled={page === data.pagination.totalPages}
              className="px-3 py-1.5 bg-white border border-slate-200 text-slate-600 rounded text-xs font-bold hover:bg-slate-50 transition-colors disabled:opacity-50 disabled:hover:bg-white disabled:cursor-not-allowed"
            >
              Next
            </button>
          </div>
        )}
      </div>

      <ConfirmModal
        isOpen={deleteModal.isOpen}
        title="Delete Order"
        message="Are you sure you want to delete this order? This action cannot be undone."
        confirmText="Delete Order"
        isDestructive={true}
        isLoading={isDeleting}
        onConfirm={handleDelete}
        onCancel={() => setDeleteModal({ isOpen: false, orderId: null })}
      />

      <ConfirmModal
        isOpen={bulkStatusModalOpen}
        title="Bulk Change Order Status"
        message={`Are you sure you want to change the status of ${selectedOrderIds.length} order(s) to "${selectedStatusName}"? Customer status emails and installment notification emails will be sent automatically for each order.`}
        confirmText={`Update ${selectedOrderIds.length} Order(s)`}
        cancelText="Cancel"
        type="primary"
        loading={isBulkUpdating}
        onConfirm={handleBulkStatusChange}
        onCancel={() => setBulkStatusModalOpen(false)}
      />

      <ConfirmModal
        isOpen={bulkDeleteModalOpen}
        title="Bulk Delete Orders"
        message={`Are you sure you want to permanently delete ${selectedOrderIds.length} selected order(s)? This action cannot be undone.`}
        confirmText={`Delete ${selectedOrderIds.length} Order(s)`}
        cancelText="Cancel"
        type="danger"
        loading={isBulkDeleting}
        onConfirm={handleBulkDelete}
        onCancel={() => setBulkDeleteModalOpen(false)}
      />

      {editModal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm animate-in fade-in">
          <div className="bg-white rounded-xl shadow-2xl w-full max-w-md overflow-hidden animate-in zoom-in-95">
            <div className="flex items-center justify-between px-5 py-4 border-b border-slate-100 bg-[#fafafa]">
              <h3 className="text-sm font-bold text-slate-800">Edit Order {editModal.order.orderNumber}</h3>
              <button onClick={() => setEditModal({ isOpen: false, order: null })} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleUpdate} className="p-6 space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Customer Email</label>
                <input 
                  type="email" 
                  value={editModal.order.customerEmail}
                  onChange={(e) => setEditModal({ ...editModal, order: { ...editModal.order, customerEmail: e.target.value }})}
                  className="w-full p-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500" 
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Total Price (DKK)</label>
                <input 
                  type="number" 
                  value={editModal.order.totalPrice}
                  onChange={(e) => setEditModal({ ...editModal, order: { ...editModal.order, totalPrice: e.target.value }})}
                  className="w-full p-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500" 
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1">Status</label>
                <select 
                  value={editModal.order.statusId || ''}
                  onChange={(e) => setEditModal({ ...editModal, order: { ...editModal.order, statusId: e.target.value }})}
                  className="w-full p-2 border border-slate-200 rounded text-sm focus:outline-none focus:border-blue-500 bg-white"
                >
                  <option value="">Select Status</option>
                  {statuses.map(s => (
                    <option key={s.id} value={s.id}>{s.name}</option>
                  ))}
                </select>
              </div>
              <div className="pt-4 flex justify-end gap-2">
                <button 
                  type="button" 
                  onClick={() => setEditModal({ isOpen: false, order: null })}
                  className="px-4 py-2 rounded text-sm font-bold text-slate-600 hover:bg-slate-100"
                >
                  Cancel
                </button>
                <button 
                  type="submit" 
                  disabled={isUpdating}
                  className="px-4 py-2 rounded text-sm font-bold text-white bg-blue-600 hover:bg-blue-700 flex items-center gap-2"
                >
                  {isUpdating && <Loader2 className="w-4 h-4 animate-spin" />}
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <CreateOrderModal
        isOpen={createOrderModalOpen}
        onClose={() => setCreateOrderModalOpen(false)}
        statuses={statuses}
        onCreated={() => fetchOrders()}
      />

    </div>
  );
};

export default OrdersPage;
