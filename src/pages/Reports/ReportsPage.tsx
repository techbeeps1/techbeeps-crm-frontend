import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { apiPath } from '../../../apiPath';
import { formatCurrencyEUR } from '../../utils/formatters';
import { MdAssessment, MdDownload, MdRefresh } from 'react-icons/md';

interface RevenueRow {
  month: string;
  invoiceCount: number;
  totalInvoiced: number;
  totalPaid: number;
}

interface EmployeeHoursRow {
  employeeId: string;
  employeeName: string;
  appointments: number;
  totalHours: number;
}

interface ReportsData {
  quoteConversion: {
    totalQuotes: number;
    acceptedQuotes: number;
    conversionRate: number;
  };
  revenueByMonth: RevenueRow[];
  hoursByEmployee: EmployeeHoursRow[];
}

const ReportsPage: React.FC = () => {
  const today = new Date();
  const firstDay = new Date(today.getFullYear(), today.getMonth(), 1);
  const toInputDate = (d: Date) => d.toISOString().slice(0, 10);

  const [startDate, setStartDate] = useState(toInputDate(firstDay));
  const [endDate, setEndDate] = useState(toInputDate(today));
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<ReportsData | null>(null);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(
        `${apiPath}/api/reports/summary?startDate=${encodeURIComponent(startDate)}&endDate=${encodeURIComponent(endDate)}`,
        { headers: token ? { Authorization: `Bearer ${token}` } : {} }
      );
      if (res.data?.success) {
        setReport({
          quoteConversion: res.data.quoteConversion,
          revenueByMonth: res.data.revenueByMonth || [],
          hoursByEmployee: res.data.hoursByEmployee || [],
        });
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load reports');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, []);

  const exportToExcel = () => {
    if (!report) return;
    const lines: string[] = [];
    lines.push(`Report Period,${startDate} to ${endDate}`);
    lines.push('');
    lines.push('QUOTE CONVERSION');
    lines.push('Total Quotes,Accepted Quotes,Conversion Rate (%)');
    lines.push(
      `${report.quoteConversion.totalQuotes},${report.quoteConversion.acceptedQuotes},${report.quoteConversion.conversionRate}`
    );
    lines.push('');
    lines.push('REVENUE PER MONTH');
    lines.push('Month,Invoices,Total Invoiced (EUR),Total Paid (EUR)');
    report.revenueByMonth.forEach((r) => {
      lines.push(`${r.month},${r.invoiceCount},${r.totalInvoiced},${r.totalPaid}`);
    });
    lines.push('');
    lines.push('HOURS PER EMPLOYEE');
    lines.push('Employee,Appointments,Total Hours');
    report.hoursByEmployee.forEach((h) => {
      const safeName = `"${String(h.employeeName || '').replace(/"/g, '""')}"`;
      lines.push(`${safeName},${h.appointments},${h.totalHours}`);
    });

    const csv = '\uFEFF' + lines.join('\r\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `CRM_Report_${startDate}_to_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const totalRevenue = (report?.revenueByMonth || []).reduce((s, r) => s + r.totalInvoiced, 0);
  const totalHours = (report?.hoursByEmployee || []).reduce((s, h) => s + h.totalHours, 0);

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200 dark:border-strokedark shadow-xs">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <MdAssessment className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-800 dark:text-white">Reports & Analytics</h1>
            <p className="text-xs text-slate-500">Quote conversion, monthly revenue, and hours per employee</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-strokedark bg-slate-50 dark:bg-meta-4 text-xs font-medium"
          />
          <span className="text-xs text-slate-400">to</span>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 rounded-xl border border-slate-200 dark:border-strokedark bg-slate-50 dark:bg-meta-4 text-xs font-medium"
          />
          <button
            type="button"
            onClick={fetchReports}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 cursor-pointer disabled:opacity-50"
          >
            <MdRefresh className="w-4 h-4" />
            <span>{loading ? 'Loading...' : 'Apply'}</span>
          </button>
          <button
            type="button"
            onClick={exportToExcel}
            disabled={!report}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 dark:border-strokedark text-slate-700 dark:text-slate-200 text-xs font-bold hover:bg-slate-50 dark:hover:bg-meta-4 cursor-pointer disabled:opacity-50"
          >
            <MdDownload className="w-4 h-4 text-emerald-600" />
            <span>Export to Excel</span>
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200 dark:border-strokedark">
          <p className="text-xs font-bold uppercase text-slate-500">Quote Conversion</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">
            {report ? `${report.quoteConversion.conversionRate}%` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            {report ? `${report.quoteConversion.acceptedQuotes} of ${report.quoteConversion.totalQuotes} quotes accepted` : ''}
          </p>
        </div>
        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200 dark:border-strokedark">
          <p className="text-xs font-bold uppercase text-slate-500">Total Invoiced Revenue</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">
            {report ? formatCurrencyEUR(totalRevenue) : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">Selected date range</p>
        </div>
        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200 dark:border-strokedark">
          <p className="text-xs font-bold uppercase text-slate-500">Total Logged Hours</p>
          <p className="text-2xl font-bold text-slate-800 dark:text-white mt-1">
            {report ? `${totalHours.toFixed(2)} hrs` : '—'}
          </p>
          <p className="text-xs text-slate-500 mt-1">Across all employees</p>
        </div>
      </div>

      {/* Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200 dark:border-strokedark">
          <h2 className="text-sm font-bold text-slate-800 dark:text-white mb-3">Revenue per Month</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-strokedark text-slate-500 uppercase">
                  <th className="py-2">Month</th>
                  <th className="py-2">Invoices</th>
                  <th className="py-2">Invoiced</th>
                  <th className="py-2">Paid</th>
                </tr>
              </thead>
              <tbody>
                {(report?.revenueByMonth || []).length === 0 ? (
                  <tr>
                    <td colSpan={4} className="py-4 text-center text-slate-400">No invoices in this period</td>
                  </tr>
                ) : (
                  report!.revenueByMonth.map((r) => (
                    <tr key={r.month} className="border-b border-slate-100 dark:border-strokedark/50">
                      <td className="py-2.5 font-semibold">{r.month}</td>
                      <td className="py-2.5">{r.invoiceCount}</td>
                      <td className="py-2.5">{formatCurrencyEUR(r.totalInvoiced)}</td>
                      <td className="py-2.5">{formatCurrencyEUR(r.totalPaid)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200 dark:border-strokedark">
          <h2 className="text-sm font-bold text-slate-800 dark:text-white mb-3">Hours per Employee</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-strokedark text-slate-500 uppercase">
                  <th className="py-2">Employee</th>
                  <th className="py-2">Appointments</th>
                  <th className="py-2">Total Hours</th>
                </tr>
              </thead>
              <tbody>
                {(report?.hoursByEmployee || []).length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-4 text-center text-slate-400">No hours in this period</td>
                  </tr>
                ) : (
                  report!.hoursByEmployee.map((h) => (
                    <tr key={h.employeeId} className="border-b border-slate-100 dark:border-strokedark/50">
                      <td className="py-2.5 font-semibold">{h.employeeName}</td>
                      <td className="py-2.5">{h.appointments}</td>
                      <td className="py-2.5">{h.totalHours} hrs</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

export default ReportsPage;
