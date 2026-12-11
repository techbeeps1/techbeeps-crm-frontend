import { useState, useEffect } from 'react';
import axios from 'axios';
import { apiPath } from '../../apiPath';

import Loader from '../common/Loader';
import UserLeadList from './UserLeads/UserLeadList';
import CsvImportExportBar from '../components/CsvImportExportBar';
import { OfflineNoticeCard } from '../components/OfflineNoticeCard';

const LeadsPage = () => {
  const [customersList, setCustomersList] = useState([] as any);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(50);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState(() => {
    const params = new URLSearchParams(window.location.search);
    const f = params.get('filter') || params.get('status');
    return f ? f.toUpperCase() : 'ALL';
  });
  const [sortConfig, setSortConfig] = useState({ key: 'leadIndex', direction: 'desc' });
  const [totalLeads, setTotalLeads] = useState(0);
  const [summaryCounts, setSummaryCounts] = useState<any>(null);
  const [totalPages, setTotalPages] = useState(1);

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedSearch(search), 250);
    return () => clearTimeout(timer);
  }, [search]);

  async function fetchCustomers() {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const params = new URLSearchParams({
        page: String(page),
        limit: String(limit),
        sortField: sortConfig.key,
        sortOrder: sortConfig.direction,
      });
      if (debouncedSearch.trim()) {
        params.set('search', debouncedSearch.trim());
      }
      if (statusFilter && statusFilter !== 'ALL') {
        params.set('status', statusFilter);
      }
      const response = await axios.get(
        `${apiPath}/leads/leadList?${params.toString()}`,
        { headers }
      );
      setCustomersList(response.data.leads || []);
      setTotalLeads(
        typeof response.data.totalLeads === 'number'
          ? response.data.totalLeads
          : (response.data.leads || []).length
      );
      setSummaryCounts(response.data.summaryCounts || null);
      setTotalPages(response.data.totalPages || 1);
    } catch (err: any) {
      console.error('Error fetching customers:', err);
      setError(err.response?.data?.message || err.message || 'Failed to connect and fetch leads');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchCustomers();
  }, [page, limit, debouncedSearch, statusFilter, sortConfig]);

  useEffect(() => {
    const handleReconnected = () => {
      fetchCustomers();
    };
    window.addEventListener('app:network-reconnected', handleReconnected);
    return () => {
      window.removeEventListener('app:network-reconnected', handleReconnected);
    };
  }, [page, limit, debouncedSearch, statusFilter, sortConfig]);

  if (loading && (!customersList || customersList.length === 0)) {
    return <Loader />;
  }

  if (error && (!customersList || customersList.length === 0)) {
    return (
      <div className="w-full min-h-[calc(100vh-84px)] bg-slate-50/50 dark:bg-boxdark-2 p-4 flex items-center justify-center">
        <OfflineNoticeCard
          title="Unable to Load Leads"
          message={error}
          onRetry={fetchCustomers}
        />
      </div>
    );
  }

  return (
    <div className="w-full min-h-[calc(100vh-84px)] bg-slate-50/50 dark:bg-boxdark-2 overflow-y-auto">
      <div className="px-4 pt-3 flex justify-end">
        <CsvImportExportBar entity="leads" label="Leads" onImported={fetchCustomers} />
      </div>
      <UserLeadList
        data={customersList}
        fetchCustomer={fetchCustomers}
        serverPagination={{
          currentPage: page,
          totalPages,
          totalCount: totalLeads,
          summaryCounts,
          entriesPerPage: limit,
          onPageChange: setPage,
          onEntriesPerPageChange: (nextLimit: number) => {
            setLimit(nextLimit);
            setPage(1);
          },
          onSearchChange: (nextSearch: string) => {
            setSearch(nextSearch);
            setPage(1);
          },
          onStatusChange: (nextStatus: string) => {
            setStatusFilter(nextStatus);
            setPage(1);
          },
          onSortChange: (nextSort: { key: string; direction: string }) => {
            setSortConfig(nextSort);
            setPage(1);
          },
        }}
      />
    </div>
  );
};

export default LeadsPage;

