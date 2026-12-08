import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { MdRestoreFromTrash, MdRefresh, MdDeleteSweep } from 'react-icons/md';
import { apiPath } from '../../../apiPath';

interface TrashItem {
  _id: string;
  entity: string;
  entityLabel: string;
  title: string;
  deletedAt: string | null;
}

const ENTITY_OPTIONS = [
  { value: 'all', label: 'All Records' },
  { value: 'customers', label: 'Customers' },
  { value: 'leads', label: 'Leads' },
  { value: 'quotes', label: 'Quotations' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'storage', label: 'Storage Units' },
];

const TrashRestore: React.FC = () => {
  const [entityFilter, setEntityFilter] = useState('all');
  const [items, setItems] = useState<TrashItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);

  const fetchTrash = async (entity = entityFilter) => {
    setLoading(true);
    setError(null);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${apiPath}/api/admin/trash?entity=${entity}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      setItems(res.data?.items || []);
    } catch (err: any) {
      setError(err?.response?.data?.message || err?.message || 'Failed to load deleted records');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrash(entityFilter);
  }, [entityFilter]);

  const handleRestore = async (item: TrashItem) => {
    setRestoringId(item._id);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(
        `${apiPath}/api/admin/trash/restore/${item.entity}/${item._id}`,
        {},
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      toast.success(res.data?.message || `${item.entityLabel} restored!`);
      setItems((prev) => prev.filter((x) => !(x._id === item._id && x.entity === item.entity)));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || err?.message || 'Failed to restore record');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="border-b border-stroke dark:border-strokedark pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h3 className="text-xl font-bold text-black dark:text-white flex items-center gap-2">
            <MdDeleteSweep className="text-primary text-2xl" />
            Trash &amp; Admin Restore
          </h3>
          <p className="text-sm text-body dark:text-bodydark mt-1">
            Soft-deleted records are preserved here. Administrators can restore them at any time.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            aria-label="Filter deleted records by type"
            value={entityFilter}
            onChange={(e) => setEntityFilter(e.target.value)}
            className="rounded-xl border border-stroke dark:border-strokedark bg-white dark:bg-form-input px-3 py-2 text-xs font-semibold text-black dark:text-white outline-none focus:border-primary"
          >
            {ENTITY_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => fetchTrash(entityFilter)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-stroke dark:border-strokedark text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-meta-4 cursor-pointer"
          >
            <MdRefresh className="text-base" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-sm text-slate-500">Loading deleted records...</div>
      ) : error ? (
        <div className="p-5 rounded-xl border border-rose-200 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-900 text-xs text-rose-700 dark:text-rose-300 flex items-center justify-between">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => fetchTrash(entityFilter)}
            className="px-3 py-1.5 rounded-lg bg-rose-600 text-white font-bold cursor-pointer"
          >
            Retry
          </button>
        </div>
      ) : items.length === 0 ? (
        <div className="py-12 text-center rounded-xl border border-dashed border-stroke dark:border-strokedark text-sm text-slate-400">
          Trash is empty — no deleted records found.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-stroke dark:border-strokedark">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 dark:bg-meta-4/50 border-b border-stroke dark:border-strokedark text-slate-500 font-bold uppercase tracking-wider">
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Record</th>
                <th className="py-3 px-4">Deleted On</th>
                <th className="py-3 px-4 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stroke dark:divide-strokedark">
              {items.map((item) => (
                <tr key={`${item.entity}-${item._id}`} className="hover:bg-slate-50/60 dark:hover:bg-meta-4/30">
                  <td className="py-3 px-4">
                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                      {item.entityLabel}
                    </span>
                  </td>
                  <td className="py-3 px-4 font-semibold text-slate-800 dark:text-white">{item.title}</td>
                  <td className="py-3 px-4 text-slate-500">
                    {item.deletedAt ? new Date(item.deletedAt).toLocaleString('en-GB') : '—'}
                  </td>
                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={restoringId === item._id}
                      onClick={() => handleRestore(item)}
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-xs cursor-pointer disabled:opacity-50"
                    >
                      <MdRestoreFromTrash className="text-sm" />
                      <span>{restoringId === item._id ? 'Restoring...' : 'Restore'}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default TrashRestore;
