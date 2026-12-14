import React, { useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { apiPath } from '../../apiPath';
import AccessibleDialog from './common/AccessibleDialog';

export type ImportEntity = 'customers' | 'leads' | 'quotes' | 'jobs' | 'storage';

interface CsvImportExportBarProps {
  entity: ImportEntity;
  label?: string;
  onImported?: () => void;
}

const EXPECTED_HEADERS: Record<ImportEntity, string[]> = {
  customers: [
    'customerIndex',
    'customerType',
    'salutation',
    'firstName',
    'lastName',
    'gender',
    'email',
    'mobile',
    'contact',
    'companyName',
    'kvkNumber',
    'vatNumber',
    'status',
    'taal',
    'findUs',
    'street',
    'houseNumber',
    'postcode',
    'city',
    'country',
  ],
  leads: [
    'customerType',
    'companyName',
    'kvkNumber',
    'vatNumber',
    'firstName',
    'lastName',
    'gender',
    'email',
    'mobile',
    'postalCode',
    'houseNumber',
    'city',
    'source',
    'language',
    'status',
    'notes',
  ],
  quotes: [
    'quoteIndex',
    'customerEmail',
    'reference',
    'status',
    'subTotal',
    'discount',
    'total',
    'btw',
    'vat',
    'date',
    'expireDate',
    'payment',
    'paid',
    'notes',
  ],
  jobs: [
    'jobIndex',
    'customerEmail',
    'date',
    'status',
    'packageName',
    'priceAgree',
    'loadStreet',
    'loadHouseNumber',
    'loadPostcode',
    'loadCity',
    'loadCountry',
    'loadFloor',
    'hasElevator',
    'unloadStreet',
    'unloadHouseNumber',
    'unloadPostcode',
    'unloadCity',
    'unloadCountry',
    'unloadFloor',
    'unloadElevator',
    'colliCount',
    'notes',
  ],
  storage: [
    'customerEmail',
    'storageCode',
    'storageType',
    'cubicMeter',
    'storageStatus',
    'percentageFill',
    'price',
    'invoicingPeriod',
    'invoicingStartDate',
    'vatPercentage',
    'includingVat',
    'invoiceReference',
    'holderState',
    'notes',
  ],
};

const parseCsvLine = (line: string): string[] => {
  const result: string[] = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  result.push(cur.trim());
  return result;
};

const CsvImportExportBar: React.FC<CsvImportExportBarProps> = ({ entity, label, onImported }) => {
  const [open, setOpen] = useState(false);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [fileName, setFileName] = useState('');
  const [updateExisting, setUpdateExisting] = useState(false);
  const [running, setRunning] = useState(false);
  const [progress, setProgress] = useState({ current: 0, total: 0 });
  const [summary, setSummary] = useState<{
    dryRun: boolean;
    wouldImport: number;
    wouldUpdate: number;
    imported: number;
    updated: number;
    duplicates: number;
    errors: { row: number; reason: string }[];
  } | null>(null);

  const downloadCsv = async (type: 'sample' | 'export') => {
    try {
      const token = localStorage.getItem('token');
      const res = await axios.get(`${apiPath}/api/import/${type}/${entity}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        responseType: 'blob',
      });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${type}-${entity}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch {
      toast.error(`Failed to download ${type} CSV`);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSummary(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result || '').replace(/\r\n/g, '\n').trim();
      const lines = text.split('\n').filter((l) => l.trim().length > 0);
      if (lines.length < 2) {
        toast.error('CSV must contain a header row and at least 1 data row.');
        setRows([]);
        return;
      }
      const headers = parseCsvLine(lines[0]);
      const expected = EXPECTED_HEADERS[entity];
      const missing = expected.filter((h) => !headers.includes(h));
      if (missing.length > 0) {
        toast.error(`Invalid CSV format. Missing columns: ${missing.join(', ')}`);
        setRows([]);
        return;
      }
      const parsed: Record<string, string>[] = [];
      for (let i = 1; i < lines.length; i++) {
        const vals = parseCsvLine(lines[i]);
        const obj: Record<string, string> = {};
        headers.forEach((h, idx) => {
          obj[h] = vals[idx] ?? '';
        });
        parsed.push(obj);
      }
      setFileName(file.name);
      setRows(parsed);
      toast.success(`Loaded ${parsed.length} row(s) from ${file.name}`);
    };
    reader.readAsText(file);
  };

  const runBatch = async (dryRun: boolean) => {
    if (rows.length === 0) {
      toast.error('Please upload a valid CSV file first.');
      return;
    }
    setRunning(true);
    setSummary(null);
    const BATCH_SIZE = 50;
    const totalBatches = Math.ceil(rows.length / BATCH_SIZE);
    setProgress({ current: 0, total: totalBatches });

    let wouldImport = 0;
    let wouldUpdate = 0;
    let imported = 0;
    let updated = 0;
    let duplicates = 0;
    const errors: { row: number; reason: string }[] = [];

    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      for (let b = 0; b < totalBatches; b++) {
        const slice = rows.slice(b * BATCH_SIZE, (b + 1) * BATCH_SIZE);
        const res = await axios.post(
          `${apiPath}/api/import/${entity}/batch`,
          { rows: slice, dryRun, updateExisting, startRowIndex: b * BATCH_SIZE + 2 },
          { headers }
        );
        wouldImport += res.data?.wouldImport || 0;
        wouldUpdate += res.data?.wouldUpdate || 0;
        imported += res.data?.imported || 0;
        updated += res.data?.updated || 0;
        duplicates += res.data?.duplicates || 0;
        if (Array.isArray(res.data?.errors)) {
          errors.push(...res.data.errors);
        }
        setProgress({ current: b + 1, total: totalBatches });
      }
      setSummary({ dryRun, wouldImport, wouldUpdate, imported, updated, duplicates, errors });
      toast.success(
        dryRun
          ? `Dry Run done: ${wouldImport} new, ${wouldUpdate} update, ${duplicates} duplicate(s)`
          : `Import done: ${imported} imported, ${updated} updated, ${duplicates} skipped`
      );
      if (!dryRun && onImported) onImported();
      if (!dryRun && errors.length === 0) setOpen(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Import failed');
    } finally {
      setRunning(false);
    }
  };

  return (
    <>
      <div className="inline-flex items-center gap-2 flex-wrap">
        <button
          type="button"
          onClick={() => downloadCsv('sample')}
          className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-strokedark bg-white dark:bg-boxdark text-slate-700 dark:text-slate-200 text-xs font-semibold hover:bg-slate-50 cursor-pointer"
        >
          Sample CSV
        </button>
        <button
          type="button"
          onClick={() => {
            setRows([]);
            setFileName('');
            setSummary(null);
            setOpen(true);
          }}
          className="px-3 py-1.5 rounded-lg bg-primary text-white text-xs font-semibold hover:opacity-90 cursor-pointer"
        >
          Import
        </button>
        <button
          type="button"
          onClick={() => downloadCsv('export')}
          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 cursor-pointer"
        >
          Export
        </button>
      </div>

      {open && (
        <AccessibleDialog
          open={open}
          onClose={() => setOpen(false)}
          maxWidthClass="max-w-lg"
          hideCloseButton
        >
          <div className="w-full rounded-2xl bg-white dark:bg-boxdark p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-strokedark pb-2.5">
              <h4 className="text-sm font-bold text-slate-800 dark:text-white">
                Import {label || entity} (CSV + Dry Run)
              </h4>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-xs font-bold text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                Close
              </button>
            </div>

            <div className="text-[11px] text-slate-500 bg-slate-50 dark:bg-meta-4/40 p-2.5 rounded-xl border border-slate-200 dark:border-strokedark">
              <strong>Required Columns:</strong> {EXPECTED_HEADERS[entity].join(', ')}
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <button
                type="button"
                onClick={() => downloadCsv('sample')}
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold cursor-pointer"
              >
                Download Sample CSV
              </button>
              <label className="px-3.5 py-1.5 rounded-lg bg-primary text-white text-xs font-bold cursor-pointer">
                Choose CSV File
                <input type="file" accept=".csv" onChange={handleFileChange} className="hidden" />
              </label>
              {fileName && (
                <span className="text-xs text-slate-600 dark:text-slate-300">
                  {fileName} ({rows.length} rows)
                </span>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
              <input
                type="checkbox"
                checked={updateExisting}
                onChange={(e) => setUpdateExisting(e.target.checked)}
              />
              <span>Update existing records if already present (fills missing/new details)</span>
            </label>

            <div className="flex items-center gap-2.5">
              <button
                type="button"
                disabled={running || rows.length === 0}
                onClick={() => runBatch(true)}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {running ? `Running (${progress.current}/${progress.total})...` : 'Run Dry Run'}
              </button>
              <button
                type="button"
                disabled={running || rows.length === 0}
                onClick={() => runBatch(false)}
                className="px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold cursor-pointer"
              >
                {running ? `Importing (${progress.current}/${progress.total})...` : 'Confirm Import'}
              </button>
            </div>

            {summary && (
              <div className="p-3 rounded-xl border border-slate-200 dark:border-strokedark bg-slate-50 dark:bg-meta-4/40 space-y-1.5 text-xs">
                <div className="font-bold">
                  {summary.dryRun ? 'Dry Run Summary (No changes saved)' : 'Import Summary'}
                </div>
                <div className="flex flex-wrap gap-3">
                  {summary.dryRun ? (
                    <>
                      <span className="text-emerald-600 font-semibold">Would Import: {summary.wouldImport}</span>
                      <span className="text-blue-600 font-semibold">Would Update: {summary.wouldUpdate}</span>
                    </>
                  ) : (
                    <>
                      <span className="text-emerald-600 font-semibold">Imported: {summary.imported}</span>
                      <span className="text-blue-600 font-semibold">Updated: {summary.updated}</span>
                    </>
                  )}
                  <span className="text-amber-600 font-semibold">Duplicates: {summary.duplicates}</span>
                  <span className="text-rose-600 font-semibold">Errors: {summary.errors.length}</span>
                </div>
                {summary.errors.length > 0 && (
                  <div className="max-h-28 overflow-y-auto text-[11px] text-rose-600 pt-1 border-t border-slate-200">
                    {summary.errors.slice(0, 20).map((err, idx) => (
                      <div key={idx}>Row {err.row}: {err.reason}</div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </AccessibleDialog>
      )}
    </>
  );
};

export default CsvImportExportBar;
