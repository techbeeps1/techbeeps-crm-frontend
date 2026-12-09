import React, { useEffect, useState, useMemo } from 'react';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import RemoveRedEyeIcon from '@mui/icons-material/RemoveRedEye';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import TrendingUpIcon from '@mui/icons-material/TrendingUp';
import CheckCircleIcon from '@mui/icons-material/CheckCircle';
import AssignmentIndIcon from '@mui/icons-material/AssignmentInd';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import KeyboardArrowDownIcon from '@mui/icons-material/KeyboardArrowDown';
import CheckIcon from '@mui/icons-material/Check';
import axios from 'axios';
import { apiPath } from '../../../apiPath';
import { useNavigate } from 'react-router-dom';
import NewUserLead from './NewUserLead';
import toast from 'react-hot-toast';

const STATUS_OPTIONS = [
  {
    value: 'New',
    label: 'New Lead',
    dotBg: 'bg-blue-500 animate-pulse',
    desc: 'Fresh lead awaiting contact',
  },
  {
    value: 'Contacted',
    label: 'Contacted',
    dotBg: 'bg-amber-500',
    desc: 'Initial conversation started',
  },
  {
    value: 'Quote Sent',
    label: 'Quote Sent',
    dotBg: 'bg-purple-500 animate-pulse',
    desc: 'Pricing quotation delivered',
  },
  {
    value: 'In Progress',
    label: 'In Progress',
    dotBg: 'bg-indigo-500',
    desc: 'Active negotiations / survey',
  },
  {
    value: 'Not Interested',
    label: 'Not Interested',
    dotBg: 'bg-rose-500',
    desc: 'Client declined / lost lead',
  },
];

const UserLeadList = ({ data = [], fetchCustomer, type = "leads", serverPagination = null }) => {
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [open, setOpen] = useState(false);
  const [openStatusRowId, setOpenStatusRowId] = useState(null);

  useEffect(() => {
    const handleClickOutside = () => {
      setOpenStatusRowId(null);
    };
    if (openStatusRowId) {
      document.addEventListener('click', handleClickOutside);
    }
    return () => {
      document.removeEventListener('click', handleClickOutside);
    };
  }, [openStatusRowId]);

  // Pure Tailwind Search, Sorting, and Pagination state
  const [searchTerm, setSearchTerm] = useState('');
  const [entriesPerPage, setEntriesPerPage] = useState(serverPagination?.entriesPerPage || 50);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState({ key: 'leadIndex', direction: 'desc' });
  const [statusFilter, setStatusFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const f = params.get('filter') || params.get('status');
    if (f) return f.toUpperCase();
    return 'ALL';
  });

  const navigate = useNavigate();

  const closeRemoveModal = () => {
    setIsRemoveModalOpen(false);
    setSelectedCustomer(null);
  };

  const handleClickOutside = (event) => {
    if (event.target.id === 'modalBackdrop') {
      closeRemoveModal();
    }
  };

  // Optional DataTable fallback cleanup
  useEffect(() => {
    if (window.$ && $.fn && $.fn.DataTable) {
      if ($.fn.DataTable.isDataTable(`#${type}`)) {
        $.fn.DataTable.isDataTable(`#${type}`) && $(`#${type}`).DataTable().destroy();
      }
    }
  }, [type]);

  const deleteCustomer = async (customerId) => {
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.delete(
        `${apiPath}/leads/lead/${customerId}`,
        { headers }
      );
      if (response.data.success) {
        closeRemoveModal();
        fetchCustomer();
        toast.success('Lead deleted successfully!');
      } else {
        toast.error('Error deleting lead');
        console.error('Error deleting lead:', response.data.msg);
      }
    } catch (error) {
      toast.error('Error deleting lead');
      console.error('Error deleting lead:', error);
    }
  };

  const updateLeadStatus = async (leadId, newStatus) => {
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.post(
        `${apiPath}/leads/leads`,
        { _id: leadId, status: newStatus },
        { headers }
      );
      if (response.data?.success) {
        toast.success(`Status updated to ${newStatus}`);
        fetchCustomer && fetchCustomer();
      } else {
        toast.error(response.data?.message || 'Failed to update status');
      }
    } catch (err) {
      toast.error('Failed to update status');
      console.error(err);
    }
  };

  // Dynamic statistics calculation (aligned with Dashboard canonical KPI counts)
  const totalLeads = serverPagination?.summaryCounts?.totalLeads ?? (serverPagination ? serverPagination.totalCount : (data ? data.length : 0));
  const newLeads = serverPagination?.summaryCounts?.newLeads ?? (data ? data.filter(item => item?.status?.toString().toLowerCase() === 'new').length : 0);
  const convertedLeads = serverPagination?.summaryCounts?.convertedLeads ?? (data ? data.filter(item => item?.status?.toString().toLowerCase() === 'converted').length : 0);
  const pendingLeads = serverPagination?.summaryCounts?.activeLeads ?? Math.max(0, totalLeads - convertedLeads);

  // Filtered and Sorted Data computation using React useMemo
  const processedData = useMemo(() => {
    let result = Array.isArray(data) ? [...data] : [];

    // Status / Pipeline Filter
    if (statusFilter && statusFilter !== 'ALL') {
      const sf = String(statusFilter).toUpperCase().trim();
      if (sf === 'PIPELINE' || sf === 'ACTIVE') {
        result = result.filter(item => {
          const s = String(item?.status || '').toLowerCase().trim();
          return s !== 'converted' && s !== 'lost' && s !== 'rejected';
        });
      } else if (sf === 'NEW') {
        result = result.filter(item => String(item?.status || '').toLowerCase().trim() === 'new');
      } else if (sf === 'CONVERTED') {
        result = result.filter(item => String(item?.status || '').toLowerCase().trim() === 'converted');
      }
    }

    // Search Filtering
    if (searchTerm && searchTerm.trim() !== '') {
      const query = String(searchTerm).toLowerCase().trim();
      result = result.filter((item) => {
        if (!item) return false;
        const fullName = `${item?.firstName || ''} ${item?.lastName || ''}`.toLowerCase();
        const email = String(item?.email || '').toLowerCase();
        const contact = String(item?.contact || '').toLowerCase();
        const status = String(item?.status || '').toLowerCase();
        const indexVal = String(item?.leadIndex || item?.customerIndex || '').toLowerCase();

        return (
          fullName.includes(query) ||
          email.includes(query) ||
          contact.includes(query) ||
          status.includes(query) ||
          indexVal.includes(query)
        );
      });
    }

    // Sorting
    if (sortConfig.key) {
      result.sort((a, b) => {
        if (!a || !b) return 0;
        let aVal = a[sortConfig.key];
        let bVal = b[sortConfig.key];

        if (sortConfig.key === 'name') {
          aVal = `${a?.firstName || ''} ${a?.lastName || ''}`.toLowerCase();
          bVal = `${b?.firstName || ''} ${b?.lastName || ''}`.toLowerCase();
        } else if (sortConfig.key === 'leadIndex' || sortConfig.key === 'customerIndex') {
          aVal = Number(a?.leadIndex || a?.customerIndex || 0);
          bVal = Number(b?.leadIndex || b?.customerIndex || 0);
        } else {
          aVal = String(aVal || '').toLowerCase();
          bVal = String(bVal || '').toLowerCase();
        }

        if (aVal < bVal) return sortConfig.direction === 'asc' ? -1 : 1;
        if (aVal > bVal) return sortConfig.direction === 'asc' ? 1 : -1;
        return 0;
      });
    }

    return result;
  }, [data, statusFilter, searchTerm, sortConfig]);

  // Pagination calculation
  const effectivePage = serverPagination ? serverPagination.currentPage : currentPage;
  const effectiveEntriesPerPage = serverPagination ? serverPagination.entriesPerPage : entriesPerPage;
  const totalCount = serverPagination ? serverPagination.totalCount : processedData.length;
  const totalPages = serverPagination
    ? Math.max(1, serverPagination.totalPages || 1)
    : (Math.ceil(processedData.length / entriesPerPage) || 1);
  const paginatedData = useMemo(() => {
    if (serverPagination) {
      return Array.isArray(data) ? data : [];
    }
    const validPage = Math.min(currentPage, totalPages);
    const start = Math.max(0, (validPage - 1) * entriesPerPage);
    return processedData.slice(start, start + entriesPerPage);
  }, [serverPagination, data, processedData, currentPage, entriesPerPage, totalPages]);

  const handleSort = (key) => {
    const nextSort = {
      key,
      direction: sortConfig.key === key && sortConfig.direction === 'asc' ? 'desc' : 'asc',
    };
    setSortConfig(nextSort);
    if (serverPagination?.onSortChange) {
      serverPagination.onSortChange(nextSort);
    }
  };

  // Helper for Lead Name initials
  const getInitials = (firstName, lastName) => {
    const f = firstName ? firstName.charAt(0).toUpperCase() : '';
    const l = lastName ? lastName.charAt(0).toUpperCase() : '';
    return (f + l) || 'L';
  };

  // Avatar colors palette
  const getAvatarBg = (index) => {
    const bgClasses = [
      'bg-blue-600 text-white',
      'bg-purple-600 text-white',
      'bg-emerald-600 text-white',
      'bg-indigo-600 text-white',
      'bg-amber-600 text-white',
      'bg-rose-600 text-white',
      'bg-cyan-600 text-white'
    ];
    return bgClasses[index % bgClasses.length];
  };

  // Status Badge renderer with Tailwind CSS
  const getStatusBadge = (status) => {
    const s = status ? status.toString().trim().toLowerCase() : '';
    if (s === 'converted') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60">
          <span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>
          Converted
        </span>
      );
    } else if (s === 'new') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-blue-50 text-blue-700 border border-blue-200/80 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-800/60">
          <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse"></span>
          New
        </span>
      );
    } else if (s === 'quote sent') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-purple-50 text-purple-700 border border-purple-200/80 dark:bg-purple-950/60 dark:text-purple-300 dark:border-purple-800/60">
          <span className="w-1.5 h-1.5 rounded-full bg-purple-500 animate-pulse"></span>
          Quote Sent
        </span>
      );
    } else if (s === 'contacted' || s === 'in progress') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-amber-50 text-amber-700 border border-amber-200/80 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60">
          <span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>
          {status}
        </span>
      );
    } else if (s === 'lost' || s === 'rejected') {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-rose-50 text-rose-700 border border-rose-200/80 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60">
          <span className="w-1.5 h-1.5 rounded-full bg-rose-500"></span>
          {status}
        </span>
      );
    } else {
      return (
        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
          <span className="w-1.5 h-1.5 rounded-full bg-slate-400"></span>
          {status || 'Pending'}
        </span>
      );
    }
  };

  return (
    <div className="w-full min-h-full bg-slate-50/50 dark:bg-boxdark-2 p-4 md:p-6 space-y-6 font-sans">
      {/* Hidden New User Lead Modal Component */}
      <NewUserLead
        setOpen={setOpen}
        open={open}
        handler={fetchCustomer}
        type={type}
      />

      {/* Dynamic Executive Stats Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Leads Card */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => { setStatusFilter('ALL'); setCurrentPage(1); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStatusFilter('ALL'); setCurrentPage(1); } }}
          className={`bg-white dark:bg-boxdark p-5 rounded-2xl border transition-all shadow-sm hover:shadow-md cursor-pointer ${
            statusFilter === 'ALL' ? 'border-primary ring-2 ring-primary/20' : 'border-slate-200/80 dark:border-strokedark'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Total {type === 'leads' ? 'Leads' : 'Customers'}
              </p>
              <h4 className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                {totalLeads}
              </h4>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-inner">
              <AssignmentIndIcon />
            </div>
          </div>
          <div className="mt-3 flex items-center text-xs text-slate-500 dark:text-slate-400 gap-1">
            <span className="text-emerald-600 font-semibold flex items-center gap-0.5">
              <TrendingUpIcon style={{ fontSize: 14 }} /> Active
            </span>
            <span>in system</span>
          </div>
        </div>

        {/* New Leads Card */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => { setStatusFilter('NEW'); setCurrentPage(1); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStatusFilter('NEW'); setCurrentPage(1); } }}
          className={`bg-white dark:bg-boxdark p-5 rounded-2xl border transition-all shadow-sm hover:shadow-md cursor-pointer ${
            statusFilter === 'NEW' ? 'border-indigo-500 ring-2 ring-indigo-500/20' : 'border-slate-200/80 dark:border-strokedark'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                New {type === 'leads' ? 'Leads' : 'Entries'}
              </p>
              <h4 className="text-2xl font-bold text-blue-600 dark:text-blue-400 mt-1">
                {newLeads}
              </h4>
            </div>
            <div className="w-12 h-12 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shadow-inner">
              <PersonAddIcon />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Awaiting initial contact</span>
          </div>
        </div>

        {/* Converted Card */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => { setStatusFilter('CONVERTED'); setCurrentPage(1); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStatusFilter('CONVERTED'); setCurrentPage(1); } }}
          className={`bg-white dark:bg-boxdark p-5 rounded-2xl border transition-all shadow-sm hover:shadow-md cursor-pointer ${
            statusFilter === 'CONVERTED' ? 'border-emerald-500 ring-2 ring-emerald-500/20' : 'border-slate-200/80 dark:border-strokedark'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Converted
              </p>
              <h4 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {convertedLeads}
              </h4>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-inner">
              <CheckCircleIcon />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Successfully closed</span>
          </div>
        </div>

        {/* Pending Card */}
        <div
          role="button"
          tabIndex={0}
          onClick={() => { setStatusFilter('PIPELINE'); setCurrentPage(1); }}
          onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setStatusFilter('PIPELINE'); setCurrentPage(1); } }}
          className={`bg-white dark:bg-boxdark p-5 rounded-2xl border transition-all shadow-sm hover:shadow-md cursor-pointer ${
            statusFilter === 'PIPELINE' || statusFilter === 'ACTIVE' ? 'border-amber-500 ring-2 ring-amber-500/20' : 'border-slate-200/80 dark:border-strokedark'
          }`}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                In Pipeline (Active)
              </p>
              <h4 className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {pendingLeads}
              </h4>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-inner">
              <TrendingUpIcon />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            <span>In progress or review</span>
          </div>
        </div>
      </div>

      {/* Main Table Card Section */}
      <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-sm p-5 md:p-6 space-y-5">
        {/* Top Action Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-strokedark">
          <div>
            <h1 className="text-xl font-bold text-slate-800 dark:text-white capitalize">
              {type === 'leads' ? 'Leads Directory' : 'Customers Directory'}
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage, filter, and track all your dynamic CRM {type} in real-time.
            </p>
          </div>

          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 active:scale-95 transition-all shadow-md shadow-primary/25 cursor-pointer"
          >
            <AddIcon fontSize="small" />
            <span className="capitalize">New {type === 'leads' ? 'Lead' : 'Customer'}</span>
          </button>
        </div>

        {/* Pure Tailwind Search & Entries Controls */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Entries per page dropdown */}
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <label htmlFor="lead-entries-per-page">Show</label>
            <select
              id="lead-entries-per-page"
              value={effectiveEntriesPerPage}
              onChange={(e) => {
                const nextLimit = Number(e.target.value);
                setEntriesPerPage(nextLimit);
                setCurrentPage(1);
                if (serverPagination?.onEntriesPerPageChange) {
                  serverPagination.onEntriesPerPageChange(nextLimit);
                }
              }}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm cursor-pointer"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
            <span>entries</span>
          </div>

          {/* Status Tabs for quick filtering */}
          <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-1">
            {[
              { id: 'ALL', label: 'All' },
              { id: 'PIPELINE', label: `In Pipeline (${pendingLeads})` },
              { id: 'NEW', label: `New (${newLeads})` },
              { id: 'CONVERTED', label: `Converted (${convertedLeads})` }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => {
                  setStatusFilter(tab.id);
                  setCurrentPage(1);
                  if (serverPagination?.onStatusChange) {
                    serverPagination.onStatusChange(tab.id);
                  }
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                  (statusFilter === tab.id || (tab.id === 'PIPELINE' && statusFilter === 'ACTIVE'))
                    ? 'bg-primary text-white shadow-sm'
                    : 'bg-white dark:bg-boxdark text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-strokedark hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Search Box */}
          <div className="relative w-full md:w-64">
            <SearchIcon style={{ fontSize: 18 }} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              aria-label={`Search ${type}`}
              placeholder={`Search ${type}...`}
              value={searchTerm}
              onChange={(e) => {
                const val = e.target.value;
                setSearchTerm(val);
                setCurrentPage(1);
                if (serverPagination?.onSearchChange) {
                  serverPagination.onSearchChange(val);
                }
              }}
              className="w-full pl-9 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-sm placeholder:text-slate-400"
            />
          </div>
        </div>

        {/* Mobile Card Layout (< 768px / 390px viewport) */}
        <div className="md:hidden space-y-3">
          {paginatedData.length > 0 ? (
            paginatedData.map((item, index) => (
              <div
                key={`mobile-lead-${item._id || index}`}
                className="rounded-xl border border-slate-200/80 dark:border-strokedark bg-slate-50/50 dark:bg-slate-800/40 p-3.5 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shadow-sm shrink-0 ${getAvatarBg(index)}`}>
                      {getInitials(item?.firstName, item?.lastName)}
                    </div>
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => (type === 'leads' ? navigate(`/leads/${item._id}`) : navigate(`/customers/${item._id}`))}
                        className="text-left font-semibold text-sm text-slate-800 dark:text-slate-100 hover:text-primary truncate block max-w-full cursor-pointer"
                      >
                        {`${item?.firstName || ''} ${item?.lastName || ''}`.trim() || 'Unnamed Lead'}
                      </button>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        #{item?.leadIndex || item?.customerIndex || index + 1}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`View ${type === 'leads' ? 'lead' : 'customer'} ${`${item?.firstName || ''} ${item?.lastName || ''}`.trim()}`}
                    onClick={() => (type === 'leads' ? navigate(`/leads/${item._id}`) : navigate(`/customers/${item._id}`))}
                    className="p-2 rounded-lg bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-primary hover:text-white transition-all shrink-0 cursor-pointer"
                  >
                    <RemoveRedEyeIcon style={{ fontSize: 16 }} />
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-600 dark:text-slate-300 pt-2 border-t border-slate-200/70 dark:border-slate-700/70">
                  <div className="flex items-center gap-2 truncate">
                    <EmailIcon style={{ fontSize: 14 }} className="text-slate-400 shrink-0" />
                    <span className="truncate">{item?.email || 'No email'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 truncate">
                      <PhoneIcon style={{ fontSize: 14 }} className="text-slate-400 shrink-0" />
                      <span className="truncate">{item?.contact || 'No contact'}</span>
                    </span>
                    <span className="shrink-0">{getStatusBadge(item?.status)}</span>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm border border-slate-100 dark:border-slate-800 rounded-xl">
              No {type} found matching your search.
            </div>
          )}
        </div>

        {/* Data Table Container (Desktop >= 768px) */}
        <div className="hidden md:block w-full overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider border-b border-slate-200 dark:border-strokedark select-none">
                <th
                  onClick={() => handleSort(type === 'leads' ? 'leadIndex' : 'customerIndex')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Number</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('name')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Name</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('email')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Email</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('contact')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Contact</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th
                  onClick={() => handleSort('status')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Status</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
              {paginatedData.length > 0 ? (
                paginatedData.map((item, index) => (
                  <tr
                    key={item._id || index}
                    onClick={() => {
                      type === 'leads'
                        ? navigate(`/leads/${item._id}`)
                        : navigate(`/customers/${item._id}`);
                    }}
                    className="group hover:bg-indigo-50/40 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    {/* Index / Number */}
                    <td className="py-3.5 px-4 font-semibold text-xs text-slate-500 dark:text-slate-400">
                      #{item?.leadIndex || item?.customerIndex || index + 1}
                    </td>

                    {/* Name with Avatar */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shadow-sm flex-shrink-0 ${getAvatarBg(index)}`}>
                          {getInitials(item?.firstName, item?.lastName)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-primary transition-colors flex items-center gap-1.5 flex-wrap">
                            <span>{item?.firstName} {item?.lastName}</span>
                            {item?.inquiryCount > 1 && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300" title={`${item.inquiryCount} inquiries submitted`}>
                                {item.inquiryCount}x
                              </span>
                            )}
                            {item?.duplicateOf && (
                              <span className="px-1.5 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400" title="Duplicate inquiry linked">
                                Duplicate
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-slate-400 dark:text-slate-500 md:hidden">
                            {item?.email}
                          </div>
                        </div>
                      </div>
                    </td>

                    {/* Email */}
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {item?.email ? (
                        <div className="flex items-center gap-2">
                          <EmailIcon style={{ fontSize: 16 }} className="text-slate-400" />
                          <span>{item.email}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-xs">No email</span>
                      )}
                    </td>

                    {/* Contact */}
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {item?.contact ? (
                        <div className="flex items-center gap-2">
                          <PhoneIcon style={{ fontSize: 16 }} className="text-slate-400" />
                          <span>{item.contact}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-xs">No contact</span>
                      )}
                    </td>

                    {/* Status with custom quick switcher */}
                    <td className="py-3.5 px-4" onClick={(e) => e.stopPropagation()}>
                      {type === 'leads' && item?.status?.toString().toLowerCase() !== 'converted' ? (
                        <div className="relative inline-block text-left">
                          <button
                            type="button"
                            onClick={() => setOpenStatusRowId(openStatusRowId === item._id ? null : item._id)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold bg-white dark:bg-boxdark border border-slate-200 dark:border-slate-700 shadow-2xs hover:border-primary/50 hover:shadow-xs transition-all cursor-pointer group"
                          >
                            <span className={`w-2 h-2 rounded-full ${
                              STATUS_OPTIONS.find(o => o.value.toLowerCase() === (item?.status || 'new').toLowerCase())?.dotBg || 'bg-blue-500'
                            }`} />
                            <span className="text-slate-700 dark:text-slate-200 font-medium">
                              {item?.status || 'New'}
                            </span>
                            <KeyboardArrowDownIcon
                              className={`text-slate-400 transition-transform duration-150 ${openStatusRowId === item._id ? 'rotate-180 text-primary' : 'group-hover:text-slate-600'}`}
                              style={{ fontSize: 16 }}
                            />
                          </button>

                          {/* Floating Status Popup for Table Row */}
                          {openStatusRowId === item._id && (
                            <div className="absolute left-0 top-full mt-1.5 w-52 bg-white dark:bg-boxdark rounded-2xl shadow-xl border border-slate-100 dark:border-strokedark p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                              <div className="px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-slate-800/60 mb-1">
                                Update Status
                              </div>
                              <div className="space-y-0.5">
                                {STATUS_OPTIONS.map((opt) => {
                                  const isSelected = (item?.status || 'New').toLowerCase() === opt.value.toLowerCase();
                                  return (
                                    <button
                                      key={opt.value}
                                      type="button"
                                      onClick={() => {
                                        updateLeadStatus(item._id, opt.value);
                                        setOpenStatusRowId(null);
                                      }}
                                      className={`w-full text-left px-2.5 py-1.5 rounded-xl flex items-center justify-between text-xs transition-all cursor-pointer ${
                                        isSelected
                                          ? 'bg-primary/10 text-primary font-bold'
                                          : 'hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2">
                                        <span className={`w-2 h-2 rounded-full ${opt.dotBg}`} />
                                        <span>{opt.label}</span>
                                      </div>
                                      {isSelected && <CheckIcon className="text-primary" style={{ fontSize: 14 }} />}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      ) : (
                        getStatusBadge(item?.status)
                      )}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4">
                      <div role="presentation" className="flex items-center justify-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => {
                            type === 'leads'
                              ? navigate(`/leads/${item._id}`)
                              : navigate(`/customers/${item._id}`);
                          }}
                          title="View Details"
                          className="p-2 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-primary hover:text-white dark:hover:bg-primary dark:hover:text-white transition-all shadow-sm cursor-pointer"
                        >
                          <RemoveRedEyeIcon style={{ fontSize: 18 }} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                    No {type} found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pure Tailwind Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 border-t border-slate-100 dark:border-strokedark text-xs text-slate-500 dark:text-slate-400">
          <div>
            Showing {totalCount > 0 ? (effectivePage - 1) * effectiveEntriesPerPage + 1 : 0} to{' '}
            {Math.min(effectivePage * effectiveEntriesPerPage, totalCount)} of {totalCount} entries
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              aria-label="Previous page"
              disabled={effectivePage === 1}
              onClick={() => {
                const next = Math.max(effectivePage - 1, 1);
                serverPagination ? serverPagination.onPageChange(next) : setCurrentPage(next);
              }}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
              <KeyboardArrowLeftIcon style={{ fontSize: 18 }} />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => (serverPagination ? serverPagination.onPageChange(page) : setCurrentPage(page))}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  effectivePage === page
                    ? 'bg-primary text-white shadow-md shadow-primary/20'
                    : 'border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700'
                }`}
              >
                {page}
              </button>
            ))}

            <button
              type="button"
              aria-label="Next page"
              disabled={effectivePage === totalPages || totalPages === 0}
              onClick={() => {
                const next = Math.min(effectivePage + 1, totalPages);
                serverPagination ? serverPagination.onPageChange(next) : setCurrentPage(next);
              }}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-40 disabled:cursor-not-allowed hover:bg-slate-100 dark:hover:bg-slate-700 transition-all cursor-pointer"
            >
              <KeyboardArrowRightIcon style={{ fontSize: 18 }} />
            </button>
          </div>
        </div>
      </div>

      {/* Redesigned Confirm Delete Modal with Tailwind CSS */}
      {isRemoveModalOpen && selectedCustomer && (
        <div
          id="modalBackdrop"
          role="presentation"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 transition-all"
          onClick={handleClickOutside}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="bg-white dark:bg-boxdark rounded-2xl shadow-2xl border border-slate-100 dark:border-strokedark p-6 max-w-md w-full"
          >
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 mx-auto mb-4">
              <DeleteIcon style={{ fontSize: 30 }} />
            </div>

            <h3 className="text-xl font-bold text-slate-800 dark:text-white text-center mb-2">
              Delete {type === 'leads' ? 'Lead' : 'Customer'}?
            </h3>

            <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-6 leading-relaxed">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {selectedCustomer.firstName} {selectedCustomer.lastName}
              </span>
              ? This {type === 'leads' ? 'lead' : 'customer'} will be moved to Trash (or archived as Inactive if linked to jobs/invoices).
            </p>

            <div className="flex items-center gap-3">
              <button
                className="flex-1 py-2.5 px-4 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 font-semibold text-sm hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                onClick={closeRemoveModal}
              >
                Cancel
              </button>
              <button
                className="flex-1 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-semibold text-sm shadow-md shadow-rose-600/20 transition-colors cursor-pointer"
                onClick={() => deleteCustomer(selectedCustomer._id)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default UserLeadList;


