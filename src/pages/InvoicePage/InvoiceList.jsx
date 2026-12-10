import React, { useContext, useEffect, useState, useMemo } from 'react';
import axios from 'axios';
import { apiPath } from '../../../apiPath';
import {
  Modal,
  Box,
} from '@mui/material';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import RemoveRedEyeIcon from '@mui/icons-material/RemoveRedEye';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import PublicIcon from '@mui/icons-material/Public';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import SearchIcon from '@mui/icons-material/Search';
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import AttachMoneyIcon from '@mui/icons-material/AttachMoney';
import CalendarTodayIcon from '@mui/icons-material/CalendarToday';
import { UserContext } from '../../UserContext';
import { useNavigate } from 'react-router-dom';
import Loader from '../../common/Loader';
import { toast } from 'react-toastify';
import { formatCurrency } from '../../utils/currencyUtil';
import { formatDateOnly } from '../../utils/timezoneUtil';
import { OfflineNoticeCard } from '../../components/OfflineNoticeCard';
import {
  MdReceiptLong,
  MdAdd,
  MdWarningAmber,
} from 'react-icons/md';

const avatarColors = [
  'bg-purple-600 text-white',
  'bg-emerald-600 text-white',
  'bg-blue-600 text-white',
  'bg-amber-600 text-white',
  'bg-rose-600 text-white',
  'bg-teal-600 text-white',
  'bg-indigo-600 text-white',
];

const getAvatarBg = (index) => avatarColors[index % avatarColors.length];

const getInitials = (first, last, fallback) => {
  if (first && last) return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase();
  if (first) return first.slice(0, 2).toUpperCase();
  if (fallback) return String(fallback).slice(0, 2).toUpperCase();
  return 'IN';
};

const getStatusStyles = (status) => {
  const s = String(status || 'Draft').toLowerCase();
  if (s === 'paid') {
    return {
      badge: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      dot: 'bg-emerald-500',
    };
  }
  if (s === 'sent') {
    return {
      badge: 'bg-sky-50 text-sky-700 border-sky-200',
      dot: 'bg-sky-500',
    };
  }
  if (s === 'overdue') {
    return {
      badge: 'bg-rose-50 text-rose-700 border-rose-200',
      dot: 'bg-rose-500',
    };
  }
  if (s === 'pending') {
    return {
      badge: 'bg-amber-50 text-amber-700 border-amber-200',
      dot: 'bg-amber-500',
    };
  }
  return {
    badge: 'bg-slate-100 text-slate-700 border-slate-200',
    dot: 'bg-slate-400',
  };
};

const InvoiceList = ({ customerId }) => {
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [invoiceData, setInvoiceData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [isDeleteModalOpen, setDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  // Search, Sorting, and Pagination state
  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(50);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalInvoices, setTotalInvoices] = useState(0);
  const [serverTotalPages, setServerTotalPages] = useState(1);
  const [sortConfig, setSortConfig] = useState({ key: 'date', direction: 'desc' });

  let navigate = useNavigate();
  const { id, role, userData, isAdmin } = useContext(UserContext) || {};
  const isUserAdmin = isAdmin || role === 'Admin' || userData?.role === 'Admin';

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(searchTerm), 250);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const handleAllInvoice = async () => {
    try {
      const params = new URLSearchParams({
        customer: customerId || '',
        page: String(currentPage),
        limit: String(entriesPerPage),
      });
      if (debouncedSearch.trim()) {
        params.set('search', debouncedSearch.trim());
      }
      const response = await axios.get(
        `${apiPath}/invoice/invoiceList?${params.toString()}`,
      );
      const data = response['data']?.invoiceData || [];
      setInvoiceData(data);
      setTotalInvoices(typeof response.data?.totalInvoices === 'number' ? response.data.totalInvoices : data.length);
      setServerTotalPages(response.data?.totalPages || 1);
    } catch (err) {
      setError('Failed to fetch invoices. Please try again later.');
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    handleAllInvoice();
  }, [customerId, currentPage, entriesPerPage, debouncedSearch]);

  const openDeleteModal = (item) => {
    setSelectedAgent(item);
    setDeleteModalOpen(true);
  };

  const closeDeleteModal = () => {
    setDeleteModalOpen(false);
    setSelectedAgent(null);
  };

  const confirmDelete = async () => {
    try {
      if (!selectedAgent || !selectedAgent._id) {
        console.error('No selected invoice to delete');
        return;
      }
      setIsDeleting(true);
      const response = await axios.delete(
        `${apiPath}/invoice/deleteInvoice/${selectedAgent._id}`,
      );
      if (response.status === 200) {
        toast.success('Invoice deleted successfully!');
        handleAllInvoice();
      }
    } catch (err) {
      console.error('Failed to delete invoice:', err);
      toast.error(
        err.response?.data?.message || err.response?.data?.msg || 'Failed to delete invoice'
      );
    } finally {
      setIsDeleting(false);
      closeDeleteModal();
    }
  };

  const handleSort = (key) => {
    setSortConfig((prev) => ({
      key,
      direction: prev.key === key && prev.direction === 'asc' ? 'desc' : 'asc',
    }));
  };

  // Filtered and Sorted Invoices
  const filteredData = useMemo(() => {
    if (!invoiceData || !Array.isArray(invoiceData)) return [];
    return invoiceData.filter((item) => {
      const num = String(item?.index || item?.invoiceNumber || '').toLowerCase();
      const clientName = `${item?.customer?.firstName || ''} ${item?.customer?.lastName || ''}`.toLowerCase();
      const email = (item?.customer?.email || '').toLowerCase();
      const contact = (item?.customer?.contact || item?.customer?.mobile || '').toLowerCase();
      const country = (item?.customer?.address?.[0]?.country || '').toLowerCase();
      const status = (item?.Status || '').toLowerCase();
      const total = String(item?.total || '').toLowerCase();
      const query = searchTerm.toLowerCase();

      return (
        num.includes(query) ||
        clientName.includes(query) ||
        email.includes(query) ||
        contact.includes(query) ||
        country.includes(query) ||
        status.includes(query) ||
        total.includes(query)
      );
    });
  }, [invoiceData, searchTerm]);

  const sortedData = useMemo(() => {
    const sorted = [...filteredData];
    if (!sortConfig.key) return sorted;

    sorted.sort((a, b) => {
      let valA = '';
      let valB = '';

      if (sortConfig.key === 'index') {
        const parseSeq = (item) => {
          const raw = String(item?.index || '').trim();
          const yearSeq = raw.match(/(\d{4})\D+(\d+)/);
          if (yearSeq) {
            return Number(yearSeq[1]) * 1000000 + Number(yearSeq[2]);
          }
          const numOnly = raw.match(/(\d+)/);
          if (numOnly) {
            return Number(numOnly[1]);
          }
          return 0;
        };
        const seqA = parseSeq(a);
        const seqB = parseSeq(b);
        if (seqA !== seqB) {
          return sortConfig.direction === 'asc' ? seqA - seqB : seqB - seqA;
        }
        const timeA = new Date(a?.date || a?.createdAt || 0).getTime();
        const timeB = new Date(b?.date || b?.createdAt || 0).getTime();
        return sortConfig.direction === 'asc' ? timeA - timeB : timeB - timeA;
      } else if (sortConfig.key === 'name') {
        valA = a?.customer?.firstName ? `${a.customer.firstName} ${a.customer.lastName || ''}` : '';
        valB = b?.customer?.firstName ? `${b.customer.firstName} ${b.customer.lastName || ''}` : '';
      } else if (sortConfig.key === 'date') {
        const parseDateMs = (item) => {
          const raw = item?.date || item?.issueDateFormatted || item?.createdAt;
          if (!raw) return 0;
          if (typeof raw === 'string') {
            const ddmmyyyy = raw.trim().match(/^(\d{2})[-/](\d{2})[-/](\d{4})$/);
            if (ddmmyyyy) {
              return new Date(Number(ddmmyyyy[3]), Number(ddmmyyyy[2]) - 1, Number(ddmmyyyy[1])).getTime();
            }
          }
          const ms = new Date(raw).getTime();
          if (!Number.isNaN(ms)) return ms;
          const fallback = new Date(item?.createdAt || 0).getTime();
          return Number.isNaN(fallback) ? 0 : fallback;
        };
        valA = parseDateMs(a);
        valB = parseDateMs(b);
        if (valA !== valB) {
          return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
        }
        const createdA = new Date(a?.createdAt || 0).getTime() || 0;
        const createdB = new Date(b?.createdAt || 0).getTime() || 0;
        return sortConfig.direction === 'asc' ? createdA - createdB : createdB - createdA;
      } else if (sortConfig.key === 'total') {
        valA = Number(a?.total || 0);
        valB = Number(b?.total || 0);
        return sortConfig.direction === 'asc' ? valA - valB : valB - valA;
      } else if (sortConfig.key === 'status') {
        valA = String(a?.Status || a?.status || 'Draft').trim().toLowerCase();
        valB = String(b?.Status || b?.status || 'Draft').trim().toLowerCase();
      }

      if (typeof valA === 'string') valA = valA.toLowerCase();
      if (typeof valB === 'string') valB = valB.toLowerCase();

      if (valA < valB) return sortConfig.direction === 'asc' ? -1 : 1;
      if (valA > valB) return sortConfig.direction === 'asc' ? 1 : -1;
      return 0;
    });

    return sorted;
  }, [filteredData, sortConfig]);

  const totalPages = Math.max(1, serverTotalPages);
  const paginatedData = sortedData;

  if (loading && invoiceData.length === 0) {
    return <Loader />;
  }

  if (error && (!invoiceData || invoiceData.length === 0)) {
    return (
      <div className="w-full max-w-6xl mx-auto py-8 px-4 flex items-center justify-center">
        <OfflineNoticeCard
          title="Unable to Load Invoices"
          message={error}
          onRetry={handleAllInvoice}
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto py-2 px-1 sm:px-2 space-y-6">
      {/* Table Container */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">

        {/* Header Controls */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center font-bold">
              <MdReceiptLong className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-base sm:text-lg font-bold text-slate-900 tracking-tight">Invoices & Billing</h1>
              <p className="text-xs text-slate-500">Manage billing statements, invoices, and payments</p>
            </div>
          </div>

          <div className="flex items-center gap-3 w-full sm:w-auto">
            {/* Search Input */}
            <div className="relative flex-1 sm:w-64">
              <SearchIcon className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" style={{ fontSize: 18 }} />
              <input
                type="text"
                aria-label="Search invoices and clients"
                placeholder="Search invoices, clients..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
              />
            </div>

            {!customerId && isUserAdmin && (
              <button
                onClick={() => navigate('/newinvoice')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl font-semibold text-xs text-white bg-gradient-to-r from-indigo-600 to-violet-600 hover:from-indigo-700 hover:to-violet-700 shadow-md shadow-indigo-500/20 active:scale-[0.98] transition-all whitespace-nowrap"
              >
                <MdAdd className="w-4 h-4" />
                <span>New Invoice</span>
              </button>
            )}
          </div>
        </div>

        {/* Mobile Card Layout (< 768px / 390px viewport) */}
        <div className="md:hidden p-3 space-y-3">
          {paginatedData.length > 0 ? (
            paginatedData.map((item, index) => {
              const initials = getInitials(
                item?.customer?.firstName,
                item?.customer?.lastName,
                item?.index || 'INV'
              );
              const avatarBg = getAvatarBg(index);
              const customerName = item.customer
                ? `${item.customer.firstName || ''} ${item.customer.lastName || ''}`.trim()
                : `Invoice #${item?.index || ''}`;
              const invoiceDate = item?.issueDateFormatted || formatDateOnly(item?.date || item?.createdAt);
              const statusStyles = getStatusStyles(item?.Status || 'Sent');
              const statusText = item?.Status || 'Sent';

              return (
                <div
                  key={`mobile-inv-${item._id || index}`}
                  className="rounded-xl border border-slate-200/80 bg-slate-50/50 p-3.5 space-y-2.5 shadow-2xs"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shadow-sm shrink-0 ${avatarBg}`}>
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate(`/invoice-detail/${item._id}`)}
                          className="text-left font-semibold text-sm text-slate-800 hover:text-primary truncate block max-w-full cursor-pointer"
                        >
                          {customerName}
                        </button>
                        <span className="text-[11px] font-semibold text-slate-500">
                          {item?.index ? `#${item.index}` : 'Draft'} · {invoiceDate}
                        </span>
                      </div>
                    </div>
                    <button
                      type="button"
                      aria-label={`View invoice ${item?.index || ''}`}
                      onClick={() => navigate(`/invoice-detail/${item._id}`)}
                      className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 hover:bg-primary hover:text-white transition-all shrink-0 cursor-pointer"
                    >
                      <RemoveRedEyeIcon style={{ fontSize: 16 }} />
                    </button>
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-200/70 text-xs">
                    <span className="font-bold text-slate-900">
                      {formatCurrency(item?.total || 0)}
                    </span>
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold border ${statusStyles.bg} ${statusStyles.text} ${statusStyles.border}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot}`} />
                      {statusText}
                    </span>
                  </div>
                </div>
              );
            })
          ) : (
            <div className="py-8 text-center text-slate-400 text-sm">
              No invoices found.
            </div>
          )}
        </div>

        {/* Table View matching exact design (Desktop >= 768px) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-100 text-[11px] font-bold text-slate-500 uppercase tracking-wider bg-slate-50/50 select-none">
                <th
                  onClick={() => handleSort('index')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>NUMBER</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('name')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>NAME</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('date')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>DATE</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('total')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>AMOUNT</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>STATUS</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-center">ACTION</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-sm">
              {paginatedData.length > 0 ? (
                paginatedData.map((item, index) => {
                  const initials = getInitials(
                    item?.customer?.firstName,
                    item?.customer?.lastName,
                    item?.index || 'INV'
                  );
                  const avatarBg = getAvatarBg(index);
                  const customerName = item.customer
                    ? `${item.customer.firstName || ''} ${item.customer.lastName || ''}`.trim()
                    : `Invoice #${item?.index || ''}`;
                  const customerSub = item?.customer?.email || item?.customer?.contact || item?.customer?.mobile || '';
                  const invoiceDate = item?.issueDateFormatted || formatDateOnly(item?.date || item?.createdAt);
                  const statusStyles = getStatusStyles(item?.Status || 'Sent');
                  const statusText = item?.Status || 'Sent';

                  return (
                    <tr
                      key={item._id || index}
                      onClick={() => navigate(`/invoice-detail/${item._id}`)}
                      className="group hover:bg-indigo-50/40 transition-colors cursor-pointer"
                    >
                      {/* NUMBER */}
                      <td className="py-3.5 px-4 font-semibold text-xs text-slate-500">
                        {item?.index ? `#${item.index}` : <span className="italic text-slate-400">Draft</span>}
                      </td>

                      {/* NAME with Avatar */}
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shadow-sm flex-shrink-0 ${avatarBg}`}>
                            {initials}
                          </div>
                          <div>
                            <div className="font-semibold text-slate-800 group-hover:text-primary transition-colors text-xs sm:text-sm">
                              {customerName}
                            </div>
                            {customerSub && (
                              <div className="text-[11px] text-slate-400 font-normal">
                                {customerSub}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* DATE */}
                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="flex items-center gap-1.5 text-xs">
                          <CalendarTodayIcon style={{ fontSize: 14 }} className="text-slate-400" />
                          <span>{invoiceDate}</span>
                        </div>
                      </td>

                      {/* AMOUNT */}
                      <td className="py-3.5 px-4 text-slate-600">
                        <div className="font-bold text-slate-900 font-mono text-xs">
                          {formatCurrency(item.total || 0)}
                        </div>
                        <div className="text-[11px] text-slate-400 font-mono">
                          Due: {formatCurrency(
                            item.balanceDue !== undefined && !isNaN(Number(item.balanceDue))
                              ? Math.max(0, Number(item.balanceDue))
                              : Math.max(0, (Number(item.total) || 0) - (Number(item.paid) || 0) - (Number(item.credited) || 0))
                          )}
                        </div>
                      </td>

                      {/* STATUS */}
                      <td className="py-3.5 px-4">
                        <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${statusStyles.badge}`}>
                          <span className={`w-1.5 h-1.5 rounded-full ${statusStyles.dot}`} />
                          <span>{statusText}</span>
                        </span>
                      </td>

                      {/* ACTION */}
                      <td className="py-3.5 px-4">
                        <div role="presentation" className="flex items-center justify-center gap-2" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => navigate(`/invoice-detail/${item._id}`)}
                            title="View Details"
                            className="p-2 rounded-lg bg-slate-100 text-slate-600 hover:bg-primary hover:text-white transition-all shadow-sm cursor-pointer"
                          >
                            <RemoveRedEyeIcon style={{ fontSize: 18 }} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-slate-400 text-xs">
                    No invoices found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Controls */}
        {(totalInvoices > entriesPerPage || totalPages > 1 || sortedData.length > 0) && (
          <div className="p-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500">
            <div className="flex items-center gap-2">
              <label htmlFor="invoice-entries-per-page">Show</label>
              <select
                id="invoice-entries-per-page"
                value={entriesPerPage}
                onChange={(e) => {
                  setEntriesPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-semibold focus:outline-none"
              >
                <option value={10}>10</option>
                <option value={25}>25</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
              <span>
                Showing {totalInvoices === 0 ? 0 : (currentPage - 1) * entriesPerPage + 1} to {Math.min(currentPage * entriesPerPage, totalInvoices)} of {totalInvoices} entries
              </span>
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <KeyboardArrowLeftIcon style={{ fontSize: 18 }} />
              </button>
              <span className="px-2.5 font-bold text-slate-700">
                {currentPage} / {totalPages}
              </span>
              <button
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                disabled={currentPage === totalPages}
                className="p-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 disabled:opacity-40 disabled:hover:bg-transparent"
              >
                <KeyboardArrowRightIcon style={{ fontSize: 18 }} />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Modern Delete Confirmation Dialog */}
      <Modal open={isDeleteModalOpen} onClose={closeDeleteModal}>
        <Box className="fixed inset-0 flex items-center justify-center p-4 z-50">
          <div role="presentation" className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm" onClick={closeDeleteModal}></div>

          <div className="relative bg-white rounded-3xl shadow-2xl max-w-md w-full p-6 border border-slate-100 z-10">
            <div className="w-12 h-12 rounded-2xl bg-red-50 text-red-600 flex items-center justify-center mx-auto mb-4 border border-red-100">
              <MdWarningAmber className="w-7 h-7" />
            </div>

            <h3 className="text-lg font-bold text-slate-900 text-center mb-1">
              Confirm Deletion
            </h3>
            <p className="text-xs text-slate-500 text-center mb-6">
              Are you sure you want to delete invoice <span className="font-bold text-slate-800">#{selectedAgent?.index}</span>? This action cannot be undone.
            </p>

            <div className="flex items-center justify-center gap-3">
              <button
                type="button"
                onClick={closeDeleteModal}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={isDeleting}
                className="w-1/2 py-2.5 rounded-xl text-xs font-bold text-white bg-red-600 hover:bg-red-700 shadow-md shadow-red-500/20 active:scale-[0.98] transition-all disabled:opacity-50"
              >
                {isDeleting ? "Deleting..." : "Yes, Delete"}
              </button>
            </div>
          </div>
        </Box>
      </Modal>
    </div>
  );
};

export default InvoiceList;
