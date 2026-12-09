import React, { useEffect, useState, useMemo } from 'react';
import EditIcon from '@mui/icons-material/Edit';
import DeleteIcon from '@mui/icons-material/Delete';
import RemoveRedEyeIcon from '@mui/icons-material/RemoveRedEye';
import PeopleIcon from '@mui/icons-material/People';
import BusinessIcon from '@mui/icons-material/Business';
import PersonIcon from '@mui/icons-material/Person';
import PublicIcon from '@mui/icons-material/Public';
import EmailIcon from '@mui/icons-material/Email';
import PhoneIcon from '@mui/icons-material/Phone';
import AddIcon from '@mui/icons-material/Add';
import SearchIcon from '@mui/icons-material/Search';
import UnfoldMoreIcon from '@mui/icons-material/UnfoldMore';
import KeyboardArrowLeftIcon from '@mui/icons-material/KeyboardArrowLeft';
import KeyboardArrowRightIcon from '@mui/icons-material/KeyboardArrowRight';
import axios from 'axios';
import { apiPath } from '../../../apiPath';
import { useNavigate } from 'react-router-dom';
import NewCustomer from './NewCustomer';
import toast from 'react-hot-toast';

const CustomerList = ({ data = [], fetchCustomer, type = "Customer", serverPagination = null }) => {
  const [isRemoveModalOpen, setIsRemoveModalOpen] = useState(false);
  const [selectedCustomer, setSelectedCustomer] = useState(null);
  const [open, setOpen] = useState(false);

  // Pure Tailwind Search, Sorting, and Pagination state
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState(serverPagination?.statusFilter || 'All');
  const [entriesPerPage, setEntriesPerPage] = useState(serverPagination?.entriesPerPage || 50);
  const [currentPage, setCurrentPage] = useState(1);
  const [sortConfig, setSortConfig] = useState({ key: 'customerIndex', direction: 'desc' });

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
      const response = await axios.delete(
        `${apiPath}/customer/deleteCustomer/${customerId}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (response.data.status) {
        closeRemoveModal();
        fetchCustomer();
        toast.success('Customer deleted successfully!');
      } else {
        toast.error('Error deleting customer');
        console.error('Error deleting customer:', response.data.msg);
      }
    } catch (error) {
      toast.error('Error deleting customer');
      console.error('Error deleting customer:', error);
    }
  };

  const resolveCustomerCountry = (item) => {
    const addr = Array.isArray(item?.address) ? item.address[0] : item?.address;
    if (addr?.country && String(addr.country).trim()) {
      return String(addr.country).trim();
    }
    const pc = String(addr?.postcode || '').trim();
    if (/^[1-9][0-9]{3}\s?[A-Za-z]{2}$/.test(pc)) {
      return 'Netherlands';
    }
    return '';
  };

  const getCustomerStatusBadge = (item) => {
    if (item?.gdprAnonymised) {
      return {
        label: 'Anonymised',
        cls: 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/60',
        dot: 'bg-amber-500',
      };
    }
    if (item?.status === 'Inactive') {
      return {
        label: 'Archived',
        cls: 'bg-slate-100 text-slate-600 border-slate-300/80 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
        dot: 'bg-slate-400',
      };
    }
    if (item?.status === 'Suspended') {
      return {
        label: 'Suspended',
        cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/60',
        dot: 'bg-rose-500',
      };
    }
    return {
      label: 'Active',
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/60',
      dot: 'bg-emerald-500',
    };
  };

  // Dynamic statistics calculation (aligned with Dashboard canonical KPI counts)
  const totalCustomers = serverPagination?.summaryCounts?.totalCustomers ?? (serverPagination ? serverPagination.totalCount : (data ? data.length : 0));
  const commercialCount = serverPagination?.summaryCounts?.commercialCount ?? (data ? data.filter(item => String(item?.typeOfCustomer || '').toLowerCase() === 'commerical' || String(item?.typeOfCustomer || '').toLowerCase() === 'commercial').length : 0);
  const individualCount = serverPagination?.summaryCounts?.individualCount ?? (data ? data.filter(item => String(item?.typeOfCustomer || '').toLowerCase() === 'individual').length : 0);
  const countriesCount = useMemo(() => {
    if (!data) return 0;
    const countriesSet = new Set(
      data
        .map(item => resolveCustomerCountry(item))
        .filter(Boolean)
    );
    return countriesSet.size;
  }, [data]);

  // Filtered and Sorted Data computation using React useMemo
  const processedData = useMemo(() => {
    let result = Array.isArray(data) ? [...data] : [];

    // Client-side Status Filtering (when serverPagination doesn't already filter)
    if (!serverPagination && statusFilter && statusFilter !== 'All') {
      result = result.filter((item) => {
        const s = item?.status || 'Active';
        if (statusFilter === 'Inactive') return s === 'Inactive';
        if (statusFilter === 'Active') return s === 'Active';
        return s === statusFilter;
      });
    }

    // Search Filtering
    if (searchTerm && searchTerm.trim() !== '') {
      const query = String(searchTerm).toLowerCase().trim();
      const cleanQuery = query.replace(/[\s\-\(\)\.]+/g, '');
      result = result.filter((item) => {
        if (!item) return false;
        const firstLast = `${item?.firstName || ''} ${item?.lastName || ''}`.trim().toLowerCase();
        const fullName = String(item?.fullName || '').toLowerCase();
        const companyName = String(item?.companyName || '').toLowerCase();
        const email = String(item?.email || '').toLowerCase();
        const contact = String(item?.contact || '').toLowerCase();
        const mobile = String(item?.mobile || '').toLowerCase();
        const cleanContact = contact.replace(/[\s\-\(\)\.]+/g, '');
        const cleanMobile = mobile.replace(/[\s\-\(\)\.]+/g, '');
        const country = resolveCustomerCountry(item).toLowerCase();
        const indexVal = String(item?.customerIndex || item?.leadIndex || '').toLowerCase();

        return (
          firstLast.includes(query) ||
          fullName.includes(query) ||
          companyName.includes(query) ||
          email.includes(query) ||
          contact.includes(query) ||
          mobile.includes(query) ||
          (cleanQuery.length > 0 && (cleanContact.includes(cleanQuery) || cleanMobile.includes(cleanQuery))) ||
          country.includes(query) ||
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
        } else if (sortConfig.key === 'country') {
          aVal = resolveCustomerCountry(a).toLowerCase();
          bVal = resolveCustomerCountry(b).toLowerCase();
        } else if (sortConfig.key === 'customerIndex' || sortConfig.key === 'leadIndex') {
          aVal = Number(a?.customerIndex || a?.leadIndex || 0);
          bVal = Number(b?.customerIndex || b?.leadIndex || 0);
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
  }, [data, searchTerm, sortConfig]);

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

  // Helper for Name initials
  const getInitials = (firstName, lastName) => {
    const f = firstName ? firstName.charAt(0).toUpperCase() : '';
    const l = lastName ? lastName.charAt(0).toUpperCase() : '';
    return (f + l) || 'C';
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

  return (
    <div className="w-full min-h-full bg-slate-50/50 dark:bg-boxdark-2 p-4 md:p-6 space-y-6 font-sans">
      {/* Hidden New Customer Modal Component */}
      <NewCustomer
        setOpen={setOpen}
        open={open}
        handler={fetchCustomer}
        type={type}
      />

      {/* Dynamic Executive Stats Overview Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Customers Card */}
        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Total Customers
              </p>
              <h4 className="text-2xl font-bold text-slate-800 dark:text-white mt-1">
                {totalCustomers}
              </h4>
            </div>
            <div className="w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center shadow-inner">
              <PeopleIcon />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Registered customer database</span>
          </div>
        </div>

        {/* Commercial Customers Card */}
        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Commercial
              </p>
              <h4 className="text-2xl font-bold text-purple-600 dark:text-purple-400 mt-1">
                {commercialCount}
              </h4>
            </div>
            <div className="w-12 h-12 rounded-xl bg-purple-50 dark:bg-purple-950/50 text-purple-600 dark:text-purple-400 flex items-center justify-center shadow-inner">
              <BusinessIcon />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Business accounts</span>
          </div>
        </div>

        {/* Individual Customers Card */}
        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Individual
              </p>
              <h4 className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 mt-1">
                {individualCount}
              </h4>
            </div>
            <div className="w-12 h-12 rounded-xl bg-emerald-50 dark:bg-emerald-950/50 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shadow-inner">
              <PersonIcon />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Personal accounts</span>
          </div>
        </div>

        {/* Countries Card */}
        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-sm hover:shadow-md transition-all">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400 uppercase tracking-wider">
                Active Countries
              </p>
              <h4 className="text-2xl font-bold text-amber-600 dark:text-amber-400 mt-1">
                {countriesCount}
              </h4>
            </div>
            <div className="w-12 h-12 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-600 dark:text-amber-400 flex items-center justify-center shadow-inner">
              <PublicIcon />
            </div>
          </div>
          <div className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            <span>Global customer reach</span>
          </div>
        </div>
      </div>

      {/* Main Table Card Section */}
      <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-sm p-5 md:p-6 space-y-5">
        {/* Top Action Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100 dark:border-strokedark">
          <div>
            <h1 className="text-xl font-bold text-slate-800 dark:text-white capitalize">
              Customers Directory
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Manage, filter, and view all your dynamic CRM customer records in real-time.
            </p>
          </div>

          <button
            onClick={() => setOpen(true)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-primary text-white font-semibold text-sm hover:bg-primary/90 active:scale-95 transition-all shadow-md shadow-primary/25 cursor-pointer"
          >
            <AddIcon fontSize="small" />
            <span className="capitalize">New Customer</span>
          </button>
        </div>

        {/* Pure Tailwind Search & Entries Controls */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          {/* Entries per page dropdown */}
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
            <label htmlFor="customer-entries-per-page">Show</label>
            <select
              id="customer-entries-per-page"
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

          {/* Status Filter + Search Box */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full sm:w-auto">
            <select
              aria-label="Filter by customer status"
              value={serverPagination?.statusFilter ?? statusFilter}
              onChange={(e) => {
                const val = e.target.value;
                setStatusFilter(val);
                setCurrentPage(1);
                if (serverPagination?.onStatusFilterChange) {
                  serverPagination.onStatusFilterChange(val);
                }
              }}
              className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-medium focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary shadow-sm cursor-pointer"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active Only</option>
              <option value="Inactive">Archived / Inactive</option>
              <option value="Suspended">Suspended</option>
            </select>

            <div className="relative w-full sm:w-64">
              <SearchIcon style={{ fontSize: 18 }} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                aria-label="Search customers"
                placeholder="Search customers..."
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
        </div>

        {/* Mobile Card Layout (< 768px / 390px viewport) */}
        <div className="md:hidden space-y-3">
          {paginatedData.length > 0 ? (
            paginatedData.map((item, index) => (
              <div
                key={`mobile-cust-${item._id || index}`}
                className="rounded-xl border border-slate-200/80 dark:border-strokedark bg-slate-50/50 dark:bg-slate-800/40 p-3.5 space-y-2.5 shadow-2xs"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shadow-sm shrink-0 ${getAvatarBg(index)}`}>
                      {getInitials(item?.firstName, item?.lastName)}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <button
                          type="button"
                          onClick={() => navigate(`/customers/${item._id}`)}
                          className="text-left font-semibold text-sm text-slate-800 dark:text-slate-100 hover:text-primary truncate block max-w-full cursor-pointer"
                        >
                          {`${item?.firstName || ''} ${item?.lastName || ''}`.trim() || item?.fullName || item?.companyName || 'Unnamed'}
                        </button>
                        {(() => {
                          const badge = getCustomerStatusBadge(item);
                          return (
                            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${badge.cls}`}>
                              <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}></span>
                              {badge.label}
                            </span>
                          );
                        })()}
                      </div>
                      <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                        #{item?.customerIndex || item?.leadIndex || index + 1}
                        {item?.companyName ? ` · ${item.companyName}` : ''}
                      </span>
                    </div>
                  </div>
                  <button
                    type="button"
                    aria-label={`View customer ${`${item?.firstName || ''} ${item?.lastName || ''}`.trim() || item?.companyName || ''}`}
                    onClick={() => navigate(`/customers/${item._id}`)}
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
                      <span className="truncate">{item?.contact || item?.mobile || 'No contact'}</span>
                    </span>
                    {resolveCustomerCountry(item) && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 shrink-0">
                        <PublicIcon style={{ fontSize: 12 }} className="text-slate-400" />
                        {resolveCustomerCountry(item)}
                      </span>
                    )}
                  </div>
                </div>
              </div>
            ))
          ) : (
            <div className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm border border-slate-100 dark:border-slate-800 rounded-xl">
              No customers found matching your search.
            </div>
          )}
        </div>

        {/* Data Table Container (Desktop >= 768px) */}
        <div className="hidden md:block w-full overflow-x-auto rounded-xl border border-slate-100 dark:border-slate-800">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/80 text-slate-500 dark:text-slate-400 text-xs font-bold uppercase tracking-wider border-b border-slate-200 dark:border-strokedark select-none">
                <th
                  onClick={() => handleSort('customerIndex')}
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
                  onClick={() => handleSort('country')}
                  className="py-3.5 px-4 text-left cursor-pointer hover:bg-slate-100 dark:hover:bg-slate-700/50 transition-colors"
                >
                  <div className="flex items-center gap-1">
                    <span>Country</span>
                    <UnfoldMoreIcon style={{ fontSize: 14 }} className="text-slate-400" />
                  </div>
                </th>
                <th className="py-3.5 px-4 text-left">Status</th>
                <th className="py-3.5 px-4 text-center">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800/60 text-sm">
              {paginatedData.length > 0 ? (
                paginatedData.map((item, index) => (
                  <tr
                    key={item._id || index}
                    onClick={() => navigate(`/customers/${item._id}`)}
                    className="group hover:bg-indigo-50/40 dark:hover:bg-slate-800/40 transition-colors cursor-pointer"
                  >
                    {/* Index / Number */}
                    <td className="py-3.5 px-4 font-semibold text-xs text-slate-500 dark:text-slate-400">
                      #{item?.customerIndex || item?.leadIndex || index + 1}
                    </td>

                    {/* Name with Avatar */}
                    <td className="py-3.5 px-4">
                      <div className="flex items-center gap-3">
                        <div className={`w-9 h-9 rounded-full flex items-center justify-center font-bold text-xs shadow-sm flex-shrink-0 ${getAvatarBg(index)}`}>
                          {getInitials(item?.firstName, item?.lastName)}
                        </div>
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-slate-100 group-hover:text-primary transition-colors">
                            {`${item?.firstName || ''} ${item?.lastName || ''}`.trim() || item?.fullName || item?.companyName || 'Unnamed'}
                          </div>
                          {item?.companyName && (
                            <div className="text-xs text-slate-500 dark:text-slate-400">
                              {item.companyName}
                            </div>
                          )}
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

                    {/* Contact (with mobile fallback) */}
                    <td className="py-3.5 px-4 text-slate-600 dark:text-slate-300">
                      {(item?.contact || item?.mobile) ? (
                        <div className="flex items-center gap-2">
                          <PhoneIcon style={{ fontSize: 16 }} className="text-slate-400" />
                          <span>{item?.contact || item?.mobile}</span>
                        </div>
                      ) : (
                        <span className="text-slate-400 italic text-xs">No contact</span>
                      )}
                    </td>

                    {/* Country Badge */}
                    <td className="py-3.5 px-4">
                      {resolveCustomerCountry(item) ? (
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200/80 dark:border-slate-700">
                          <PublicIcon style={{ fontSize: 14 }} className="text-slate-400" />
                          {resolveCustomerCountry(item)}
                        </span>
                      ) : (
                        <span className="text-slate-400 italic text-xs">N/A</span>
                      )}
                    </td>

                    {/* Status Badge */}
                    <td className="py-3.5 px-4">
                      {(() => {
                        const badge = getCustomerStatusBadge(item);
                        return (
                          <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${badge.cls}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${badge.dot}`}></span>
                            {badge.label}
                          </span>
                        );
                      })()}
                    </td>

                    {/* Actions */}
                    <td className="py-3.5 px-4">
                      <div role="presentation" className="flex items-center justify-center gap-2" onClick={(e) => e.stopPropagation()}>
                        <button
                          onClick={() => navigate(`/customers/${item._id}`)}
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
                  <td colSpan={7} className="py-8 text-center text-slate-400 dark:text-slate-500 text-sm">
                    No customers found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {/* Pure Tailwind Pagination Footer */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-3 text-xs text-slate-500 dark:text-slate-400">
          <div>
            Showing {totalCount === 0 ? 0 : (effectivePage - 1) * effectiveEntriesPerPage + 1} to{' '}
            {Math.min(effectivePage * effectiveEntriesPerPage, totalCount)} of {totalCount} entries
          </div>

          <div className="flex items-center gap-1.5 self-center sm:self-auto">
            <button
              type="button"
              aria-label="Previous page"
              onClick={() => {
                const next = Math.max(effectivePage - 1, 1);
                serverPagination ? serverPagination.onPageChange(next) : setCurrentPage(next);
              }}
              disabled={effectivePage === 1}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent transition-all cursor-pointer"
            >
              <KeyboardArrowLeftIcon style={{ fontSize: 18 }} />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((pageNum) => (
              <button
                key={pageNum}
                onClick={() => (serverPagination ? serverPagination.onPageChange(pageNum) : setCurrentPage(pageNum))}
                className={`w-8 h-8 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                  effectivePage === pageNum
                    ? 'bg-primary text-white shadow-md shadow-primary/25'
                    : 'border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300'
                }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              type="button"
              aria-label="Next page"
              onClick={() => {
                const next = Math.min(effectivePage + 1, totalPages);
                serverPagination ? serverPagination.onPageChange(next) : setCurrentPage(next);
              }}
              disabled={effectivePage === totalPages || totalPages === 0}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-40 disabled:hover:bg-transparent transition-all cursor-pointer"
            >
              <KeyboardArrowRightIcon style={{ fontSize: 18 }} />
            </button>
          </div>
        </div>
      </div>

      {/* Glassmorphism Remove Customer Dialog */}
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
            className="bg-white dark:bg-boxdark rounded-2xl shadow-2xl border border-slate-100 dark:border-strokedark p-6 max-w-md w-full animate-in fade-in zoom-in duration-200"
          >
            <div className="flex items-center justify-center w-14 h-14 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 dark:text-rose-400 mx-auto mb-4">
              <DeleteIcon style={{ fontSize: 30 }} />
            </div>

            <h3 className="text-xl font-bold text-slate-800 dark:text-white text-center mb-2">
              Delete Customer?
            </h3>

            <p className="text-sm text-slate-500 dark:text-slate-400 text-center mb-6 leading-relaxed">
              Are you sure you want to delete{' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {selectedCustomer.firstName} {selectedCustomer.lastName}
              </span>
              ? If this customer has linked jobs, quotes, or invoices, it will be archived as Inactive to preserve financial records. Otherwise, it will be moved to Trash (recoverable by Admin).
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

export default CustomerList;

