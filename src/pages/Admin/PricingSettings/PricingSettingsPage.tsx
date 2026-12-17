import React, { useEffect, useState } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { apiPath } from '../../../../apiPath';
import {
  MdOutlineTune,
  MdSave,
  MdContentCopy,
  MdPlayArrow,
  MdCheckCircle,
  MdExpandMore,
  MdExpandLess,
  MdClose,
  MdCompareArrows,
  MdAdd,
  MdDelete,
  MdDifference,
} from 'react-icons/md';

interface FieldDef {
  key: string;
  label: string;
  type: 'number' | 'boolean' | 'select' | 'string';
  unit?: string;
  min?: number;
  max?: number;
  options?: string[];
}

interface GroupDef {
  key: string;
  group: number;
  label: string;
  description: string;
  isArray?: boolean;
  fields?: FieldDef[];
}

interface VersionSummary {
  _id?: string;
  version: number;
  name: string;
  description?: string;
  startDate?: string;
  isActive: boolean;
}

interface SimulationRow {
  id: string;
  label: string;
  activeFixedPrice: number;
  draftFixedPrice: number;
  delta: number;
  deltaPercent: number;
  activeCost: number;
  draftCost: number;
  activeMarginPercent: number;
  draftMarginPercent: number;
}

const PricingSettingsPage: React.FC = () => {
  const [definitions, setDefinitions] = useState<GroupDef[]>([]);
  const [versions, setVersions] = useState<VersionSummary[]>([]);
  const [selectedVersion, setSelectedVersion] = useState<number>(3);
  const [activeVersionNum, setActiveVersionNum] = useState<number>(3);
  const [publishDate, setPublishDate] = useState<string>(new Date().toISOString().split('T')[0]);
  const [settingsData, setSettingsData] = useState<Record<string, any>>({});
  const [isActiveVersion, setIsActiveVersion] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(true);
  const [saving, setSaving] = useState<boolean>(false);
  const [openGroup, setOpenGroup] = useState<string>('arbeid');
  const [simulating, setSimulating] = useState<boolean>(false);
  const [simulationResults, setSimulationResults] = useState<SimulationRow[] | null>(null);
  const [diffLoading, setDiffLoading] = useState<boolean>(false);
  const [diffResults, setDiffResults] = useState<Array<{ path: string; oldValue: any; newValue: any }> | null>(null);
  const [auditLog, setAuditLog] = useState<any[]>([]);
  const [auditPage, setAuditPage] = useState<number>(1);
  const [auditPageSize, setAuditPageSize] = useState<number>(10);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setAuditPage(1);
  }, [selectedVersion, auditLog.length, auditPageSize]);

  const fetchInitial = async () => {
    setLoading(true);
    try {
      const [defRes, verRes, activeRes] = await Promise.all([
        axios.get(`${apiPath}/api/pricing-v3/definitions`),
        axios.get(`${apiPath}/api/pricing-v3/settings/versions`),
        axios.get(`${apiPath}/api/pricing-v3/settings`),
      ]);
      if (defRes.data?.definitions) setDefinitions(defRes.data.definitions);
      if (verRes.data?.versions) setVersions(verRes.data.versions);
      if (activeRes.data?.settings) {
        setSettingsData(activeRes.data.settings);
        const ver = activeRes.data.version || 3;
        setSelectedVersion(ver);
        setActiveVersionNum(ver);
        setIsActiveVersion(Boolean(activeRes.data.isActive));
        if (Array.isArray(activeRes.data.auditLog)) {
          setAuditLog(activeRes.data.auditLog);
        } else {
          try {
            const vRes = await axios.get(`${apiPath}/api/pricing-v3/settings/version/${ver}`);
            setAuditLog(Array.isArray(vRes.data?.version?.auditLog) ? vRes.data.version.auditLog : []);
          } catch {
            setAuditLog([]);
          }
        }
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to load Pricing Engine v3 settings');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInitial();
  }, []);

  const handleSelectVersion = async (vNum: number) => {
    setSelectedVersion(vNum);
    try {
      const res = await axios.get(`${apiPath}/api/pricing-v3/settings/version/${vNum}`);
      if (res.data?.version) {
        setSettingsData(res.data.version.settings || {});
        setAuditLog(Array.isArray(res.data.version.auditLog) ? res.data.version.auditLog : []);
        setIsActiveVersion(Boolean(res.data.version.isActive));
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || `Failed to load version ${vNum}`);
    }
  };

  const validateSettingsPayload = (data: Record<string, any>): Record<string, string> => {
    const nextErrors: Record<string, string> = {};
    for (const def of definitions) {
      const groupVal = data?.[def.key];
      if (!groupVal || def.isArray || !Array.isArray(def.fields)) continue;
      for (const field of def.fields) {
        const raw = groupVal[field.key];
        if (raw === undefined) continue;
        if (field.type === 'number') {
          if (raw === '' || raw === null || isNaN(Number(raw)) || !Number.isFinite(Number(raw))) {
            nextErrors[`${def.key}.${field.key}`] =
              `${field.label} must be a valid number${field.min !== undefined && field.max !== undefined ? ` between ${field.min} and ${field.max}` : ''}.`;
            continue;
          }
          const n = Number(raw);
          if ((field.min !== undefined && n < field.min) || (field.max !== undefined && n > field.max)) {
            nextErrors[`${def.key}.${field.key}`] =
              `Value ${n}${field.unit ? ' ' + field.unit : ''} is outside the allowed range [${field.min}, ${field.max}].`;
          }
        }
      }
    }
    if (data?.ploeg?.min !== undefined && data?.ploeg?.max !== undefined) {
      const minCrew = Number(data.ploeg.min);
      const maxCrew = Number(data.ploeg.max);
      if (Number.isFinite(minCrew) && Number.isFinite(maxCrew) && minCrew > maxCrew) {
        nextErrors['ploeg.min'] = `Minimum Crew Size (${minCrew}) cannot exceed Maximum Crew Size (${maxCrew}).`;
      }
    }
    return nextErrors;
  };

  const applyBackendErrors = (err: any) => {
    const serverErrors = err?.response?.data?.errors;
    if (Array.isArray(serverErrors) && serverErrors.length > 0) {
      const map: Record<string, string> = {};
      serverErrors.forEach((e: any) => {
        if (e?.path && e?.message) map[e.path] = e.message;
      });
      if (Object.keys(map).length > 0) {
        setFieldErrors(map);
        const firstGroup = serverErrors[0]?.path?.split('.')[0];
        if (firstGroup) setOpenGroup(firstGroup);
      }
    }
  };

  const handleFieldChange = (groupKey: string, fieldKey: string, value: any) => {
    setSettingsData((prev) => {
      const next = {
        ...prev,
        [groupKey]: {
          ...(prev[groupKey] || {}),
          [fieldKey]: value,
        },
      };
      setFieldErrors(validateSettingsPayload(next));
      return next;
    });
  };

  const handleArrayItemChange = (groupKey: string, idx: number, fieldKey: string, value: any) => {
    setSettingsData((prev) => {
      const arr = Array.isArray(prev[groupKey]) ? [...prev[groupKey]] : [];
      arr[idx] = { ...arr[idx], [fieldKey]: value };
      return { ...prev, [groupKey]: arr };
    });
  };

  const handleAddArrayRow = (groupKey: string) => {
    setSettingsData((prev) => {
      const arr = Array.isArray(prev[groupKey]) ? [...prev[groupKey]] : [];
      const template = arr.length > 0 ? { ...arr[0] } : { id: `item_${Date.now()}`, naam: 'New Item' };
      Object.keys(template).forEach((k) => {
        if (typeof template[k] === 'number') template[k] = 0;
        else if (typeof template[k] === 'boolean') template[k] = false;
        else if (k === 'id') template[k] = `${groupKey}_${arr.length + 1}`;
        else if (k === 'naam') template[k] = 'New Item';
      });
      return { ...prev, [groupKey]: [...arr, template] };
    });
  };

  const handleDeleteArrayRow = (groupKey: string, idx: number) => {
    setSettingsData((prev) => {
      const arr = Array.isArray(prev[groupKey]) ? [...prev[groupKey]] : [];
      arr.splice(idx, 1);
      return { ...prev, [groupKey]: arr };
    });
  };

  const handleSave = async () => {
    const validationErrors = validateSettingsPayload(settingsData);
    setFieldErrors(validationErrors);
    const firstKey = Object.keys(validationErrors)[0];
    if (firstKey) {
      setOpenGroup(firstKey.split('.')[0]);
      toast.error(validationErrors[firstKey]);
      return;
    }

    setSaving(true);
    try {
      const res = await axios.put(`${apiPath}/api/pricing-v3/settings/version/${selectedVersion}`, {
        settings: settingsData,
      });
      if (Array.isArray(res.data?.version?.auditLog)) {
        setAuditLog(res.data.version.auditLog);
      }
      toast.success(`Pricing version v${selectedVersion} saved successfully!`);
    } catch (err: any) {
      applyBackendErrors(err);
      toast.error(err?.response?.data?.message || 'Failed to save pricing settings');
    } finally {
      setSaving(false);
    }
  };

  const handleCloneDraft = async () => {
    const validationErrors = validateSettingsPayload(settingsData);
    setFieldErrors(validationErrors);
    const firstKey = Object.keys(validationErrors)[0];
    if (firstKey) {
      setOpenGroup(firstKey.split('.')[0]);
      toast.error(validationErrors[firstKey]);
      return;
    }

    const maxVer = versions.reduce((acc, v) => Math.max(acc, v.version), 3);
    const nextVer = maxVer + 1;
    try {
      await axios.post(`${apiPath}/api/pricing-v3/settings`, {
        version: nextVer,
        name: `Draft v${nextVer} (Cloned from v${selectedVersion})`,
        cloneFromVersion: selectedVersion,
        settings: settingsData,
        isActive: false,
      });
      toast.success(`Created new draft version v${nextVer}`);
      const verRes = await axios.get(`${apiPath}/api/pricing-v3/settings/versions`);
      if (verRes.data?.versions) setVersions(verRes.data.versions);
      await handleSelectVersion(nextVer);
    } catch (err: any) {
      applyBackendErrors(err);
      toast.error(err?.response?.data?.message || 'Failed to clone draft version');
    }
  };

  const handleSimulate = async () => {
    const validationErrors = validateSettingsPayload(settingsData);
    setFieldErrors(validationErrors);
    const firstKey = Object.keys(validationErrors)[0];
    if (firstKey) {
      setOpenGroup(firstKey.split('.')[0]);
      toast.error(validationErrors[firstKey]);
      return;
    }

    setSimulating(true);
    try {
      const res = await axios.post(`${apiPath}/api/pricing-v3/settings/version/${selectedVersion}/simulate`, {
        settingsOverrides: settingsData,
      });
      if (res.data?.simulations) {
        setSimulationResults(res.data.simulations);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Simulation failed');
    } finally {
      setSimulating(false);
    }
  };

  const handleDiff = async () => {
    setDiffLoading(true);
    try {
      const res = await axios.get(`${apiPath}/api/pricing-v3/settings/diff/${activeVersionNum}/${selectedVersion}`);
      if (res.data?.differences) {
        setDiffResults(res.data.differences);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to compute diff');
    } finally {
      setDiffLoading(false);
    }
  };

  const handleActivate = async () => {
    try {
      const res = await axios.post(`${apiPath}/api/pricing-v3/settings/version/${selectedVersion}/activate`, {
        startDate: publishDate,
      });
      if (Array.isArray(res.data?.version?.auditLog)) {
        setAuditLog(res.data.version.auditLog);
      }
      toast.success(`Version v${selectedVersion} is now LIVE / Active (effective ${publishDate})!`);
      setIsActiveVersion(true);
      setActiveVersionNum(selectedVersion);
      const verRes = await axios.get(`${apiPath}/api/pricing-v3/settings/versions`);
      if (verRes.data?.versions) setVersions(verRes.data.versions);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to activate version');
    }
  };

  if (loading) {
    return (
      <div className="p-8 text-center text-gray-500">
        Loading Pricing Engine v3 (22 Setting Groups)...
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl p-4 sm:p-6">
      {/* Header & Version Controls */}
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-gray-200 bg-white p-5 shadow-sm dark:border-strokedark dark:bg-boxdark md:flex-row md:items-center md:justify-between">
        <div>
          <div className="flex items-center gap-2">
            <MdOutlineTune className="text-2xl text-primary" />
            <h1 className="text-xl font-bold text-black dark:text-white">
              Prices &amp; Calculation Rules (Engine v3)
            </h1>
            {isActiveVersion ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2.5 py-0.5 text-xs font-semibold text-green-800">
                <MdCheckCircle /> ACTIVE
              </span>
            ) : (
              <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                DRAFT
              </span>
            )}
          </div>
          <p className="mt-1 text-sm text-gray-500">
            Configure all 22 calculation groups without hardcoded values. Test changes using Simulation before publishing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedVersion}
            onChange={(e) => handleSelectVersion(Number(e.target.value))}
            className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 dark:border-strokedark dark:bg-meta-4 dark:text-white"
          >
            {versions.length === 0 && <option value={3}>v3 (Active)</option>}
            {versions.map((v) => (
              <option key={v.version} value={v.version}>
                v{v.version} — {v.name} {v.isActive ? '(Active)' : '(Draft)'}
              </option>
            ))}
          </select>

          <button
            onClick={handleCloneDraft}
            className="inline-flex items-center gap-1.5 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <MdContentCopy /> Clone Draft
          </button>

          <button
            onClick={handleSimulate}
            disabled={simulating}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <MdPlayArrow /> {simulating ? 'Simulating...' : 'Simulate'}
          </button>

          {!isActiveVersion && (
            <button
              onClick={handleDiff}
              disabled={diffLoading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-300 bg-indigo-50 px-3 py-2 text-sm font-medium text-indigo-700 hover:bg-indigo-100 disabled:opacity-50"
            >
              <MdDifference /> {diffLoading ? 'Comparing...' : `Diff vs v${activeVersionNum}`}
            </button>
          )}

          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-3.5 py-2 text-sm font-medium text-white hover:bg-opacity-90 disabled:opacity-50"
          >
            <MdSave /> {saving ? 'Saving...' : 'Save'}
          </button>

          {!isActiveVersion && (
            <div className="flex items-center gap-1.5">
              <input
                type="date"
                value={publishDate}
                onChange={(e) => setPublishDate(e.target.value)}
                title="Effective Start Date"
                className="rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-sm text-gray-700"
              />
              <button
                onClick={handleActivate}
                className="inline-flex items-center gap-1.5 rounded-lg bg-green-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-green-700"
              >
                <MdCheckCircle /> Publish Live
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 22 Groups Accordion */}
      <div className="space-y-3">
        {definitions.map((def) => {
          const isOpen = openGroup === def.key;
          const groupVal = settingsData[def.key];

          return (
            <div
              key={def.key}
              className="overflow-hidden rounded-xl border border-gray-200 bg-white shadow-sm dark:border-strokedark dark:bg-boxdark"
            >
              <button
                type="button"
                onClick={() => setOpenGroup(isOpen ? '' : def.key)}
                className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-gray-50 dark:hover:bg-meta-4"
              >
                <div>
                  <div className="flex items-center gap-2">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                      {def.group}
                    </span>
                    <span className="font-semibold text-black dark:text-white">{def.label}</span>
                    <span className="text-xs text-gray-400">({def.key})</span>
                  </div>
                  <p className="mt-0.5 text-xs text-gray-500">{def.description}</p>
                </div>
                {isOpen ? <MdExpandLess className="text-xl text-gray-500" /> : <MdExpandMore className="text-xl text-gray-500" />}
              </button>

              {isOpen && (
                <div className="border-t border-gray-100 p-5 dark:border-strokedark">
                  {def.isArray && Array.isArray(groupVal) ? (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead>
                          <tr className="border-b border-gray-200 text-xs uppercase text-gray-500">
                            {groupVal.length > 0 &&
                              Object.keys(groupVal[0]).map((colKey) => (
                                <th key={colKey} className="px-3 py-2">
                                  {colKey}
                                </th>
                              ))}
                            <th className="px-3 py-2 text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                          {groupVal.map((item: any, idx: number) => (
                            <tr key={idx}>
                              {Object.keys(item).map((colKey) => (
                                <td key={colKey} className="px-3 py-2">
                                  {typeof item[colKey] === 'boolean' ? (
                                    <input
                                      type="checkbox"
                                      checked={item[colKey]}
                                      onChange={(e) => handleArrayItemChange(def.key, idx, colKey, e.target.checked)}
                                      className="h-4 w-4 accent-primary"
                                    />
                                  ) : typeof item[colKey] === 'number' ? (
                                    <input
                                      type="number"
                                      step="any"
                                      value={item[colKey]}
                                      onChange={(e) => handleArrayItemChange(def.key, idx, colKey, Number(e.target.value))}
                                      className="w-24 rounded border border-gray-300 px-2 py-1 text-sm"
                                    />
                                  ) : (
                                    <input
                                      type="text"
                                      value={item[colKey] ?? ''}
                                      onChange={(e) => handleArrayItemChange(def.key, idx, colKey, e.target.value)}
                                      className="w-32 rounded border border-gray-300 px-2 py-1 text-sm"
                                    />
                                  )}
                                </td>
                              ))}
                              <td className="px-3 py-2 text-right">
                                <button
                                  type="button"
                                  onClick={() => handleDeleteArrayRow(def.key, idx)}
                                  title="Delete row"
                                  className="rounded p-1 text-red-500 hover:bg-red-50"
                                >
                                  <MdDelete />
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      <div className="mt-3 flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleAddArrayRow(def.key)}
                          className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs font-medium text-gray-700 hover:bg-gray-50"
                        >
                          <MdAdd /> Add Item
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                      {(def.fields || []).map((field) => {
                        const val = groupVal ? groupVal[field.key] : '';
                        return (
                          <div key={field.key} className="flex flex-col gap-1">
                            <label className="text-xs font-medium text-gray-600 dark:text-gray-300">
                              {field.label} {field.unit ? `(${field.unit})` : ''}
                            </label>
                            {field.type === 'boolean' ? (
                              <label className="inline-flex cursor-pointer items-center gap-2 pt-1">
                                <input
                                  type="checkbox"
                                  checked={Boolean(val)}
                                  onChange={(e) => handleFieldChange(def.key, field.key, e.target.checked)}
                                  className="h-4 w-4 accent-primary"
                                />
                                <span className="text-sm text-gray-700 dark:text-gray-200">
                                  {val ? 'Enabled' : 'Disabled'}
                                </span>
                              </label>
                            ) : field.type === 'select' ? (
                              <select
                                value={val ?? ''}
                                onChange={(e) => handleFieldChange(def.key, field.key, e.target.value)}
                                className="rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm dark:border-strokedark dark:bg-meta-4"
                              >
                                {(field.options || []).map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                              </select>
                            ) : (
                              <>
                                <input
                                  type={field.type === 'number' ? 'number' : 'text'}
                                  step="any"
                                  min={field.min}
                                  max={field.max}
                                  value={val ?? ''}
                                  onChange={(e) =>
                                    handleFieldChange(
                                      def.key,
                                      field.key,
                                      field.type === 'number'
                                        ? (e.target.value === '' ? '' : Number(e.target.value))
                                        : e.target.value
                                    )
                                  }
                                  className={`rounded-lg border px-3 py-2 text-sm dark:bg-meta-4 ${
                                    fieldErrors[`${def.key}.${field.key}`]
                                      ? 'border-red-500 bg-red-50/40 focus:border-red-600'
                                      : 'border-gray-300 bg-white dark:border-strokedark'
                                  }`}
                                />
                                {fieldErrors[`${def.key}.${field.key}`] ? (
                                  <span className="text-[11px] font-medium text-red-600">
                                    {fieldErrors[`${def.key}.${field.key}`]}
                                  </span>
                                ) : field.type === 'number' && field.min !== undefined && field.max !== undefined ? (
                                  <span className="text-[10px] text-gray-400">
                                    Allowed: {field.min} – {field.max}{field.unit ? ` ${field.unit}` : ''}
                                  </span>
                                ) : null}
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {/* Simulation Comparison Modal */}
      {simulationResults && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-4xl rounded-xl bg-white p-6 shadow-xl dark:bg-boxdark">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <MdCompareArrows className="text-2xl text-indigo-600" />
                <h2 className="text-lg font-bold text-black dark:text-white">
                  Draft Simulation Impact (v{selectedVersion} vs Active)
                </h2>
              </div>
              <button
                onClick={() => setSimulationResults(null)}
                className="rounded-lg p-1 text-gray-500 hover:bg-gray-100"
              >
                <MdClose className="text-xl" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b text-xs uppercase text-gray-500">
                    <th className="py-2 pr-4">Scenario</th>
                    <th className="py-2 pr-4">Active Price</th>
                    <th className="py-2 pr-4">Draft Price</th>
                    <th className="py-2 pr-4">Delta</th>
                    <th className="py-2 pr-4">Active Margin</th>
                    <th className="py-2">Draft Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {simulationResults.map((row) => (
                    <tr key={row.id}>
                      <td className="py-2.5 pr-4 font-medium">{row.label}</td>
                      <td className="py-2.5 pr-4">€{row.activeFixedPrice}</td>
                      <td className="py-2.5 pr-4 font-semibold">€{row.draftFixedPrice}</td>
                      <td
                        className={`py-2.5 pr-4 font-semibold ${
                          row.delta > 0 ? 'text-green-600' : row.delta < 0 ? 'text-red-600' : 'text-gray-500'
                        }`}
                      >
                        {row.delta > 0 ? `+€${row.delta}` : `€${row.delta}`} ({row.deltaPercent}%)
                      </td>
                      <td className="py-2.5 pr-4">{row.activeMarginPercent}%</td>
                      <td className="py-2.5">{row.draftMarginPercent}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setSimulationResults(null)}
                className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* C25: Version Audit Log (Who, When, Key, Old -> New) */}
      {(() => {
        const reversedAuditLog = [...auditLog].reverse();
        const totalAuditCount = reversedAuditLog.length;
        const totalAuditPages = Math.max(1, Math.ceil(totalAuditCount / auditPageSize));
        const safeAuditPage = Math.min(auditPage, totalAuditPages);
        const auditStartIdx = (safeAuditPage - 1) * auditPageSize;
        const paginatedAuditLog = reversedAuditLog.slice(auditStartIdx, auditStartIdx + auditPageSize);

        return (
          <div className="mt-6 rounded-xl border border-stroke bg-white p-5 shadow-sm dark:border-strokedark dark:bg-boxdark">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-bold text-black dark:text-white">
                Audit Log — Version v{selectedVersion} Change History
              </h3>
              <div className="flex items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs text-gray-500">
                  <span>Rows:</span>
                  <select
                    aria-label="Audit log rows per page"
                    value={auditPageSize}
                    onChange={(e) => setAuditPageSize(Number(e.target.value))}
                    className="rounded border border-gray-300 bg-white px-2 py-1 text-xs text-gray-700 dark:border-strokedark dark:bg-meta-4 dark:text-gray-200"
                  >
                    <option value={10}>10</option>
                    <option value={25}>25</option>
                    <option value={50}>50</option>
                  </select>
                </label>
                <span className="text-xs text-gray-500">
                  {totalAuditCount} recorded change(s)
                </span>
              </div>
            </div>
            {totalAuditCount === 0 ? (
              <p className="text-xs text-gray-500 py-2">
                No setting changes recorded yet on v{selectedVersion}. Saving a change logs who changed what, when, old value, and new value.
              </p>
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b text-[11px] uppercase text-gray-500">
                        <th className="py-2 pr-3">When</th>
                        <th className="py-2 pr-3">Who</th>
                        <th className="py-2 pr-3">Setting Key</th>
                        <th className="py-2 pr-3">Old Value</th>
                        <th className="py-2">New Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y">
                      {paginatedAuditLog.map((entry: any, idx: number) => (
                        <tr key={auditStartIdx + idx}>
                          <td className="py-2 pr-3 whitespace-nowrap text-gray-600 dark:text-gray-300">
                            {entry.changedAt ? new Date(entry.changedAt).toLocaleString() : '—'}
                          </td>
                          <td className="py-2 pr-3 font-medium text-gray-800 dark:text-gray-200">
                            {entry.changedByName || 'Admin'}
                          </td>
                          <td className="py-2 pr-3 font-mono text-indigo-700 dark:text-indigo-400">
                            {entry.field}
                          </td>
                          <td className="py-2 pr-3 text-red-600">{JSON.stringify(entry.oldValue)}</td>
                          <td className="py-2 font-semibold text-green-600">{JSON.stringify(entry.newValue)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {totalAuditCount > auditPageSize && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-gray-200 pt-3 text-xs text-gray-600 dark:border-strokedark dark:text-gray-300">
                    <span>
                      Showing {auditStartIdx + 1}–{Math.min(auditStartIdx + auditPageSize, totalAuditCount)} of {totalAuditCount}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={safeAuditPage <= 1}
                        onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                        className="rounded border border-gray-300 px-2.5 py-1 font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed dark:border-strokedark dark:hover:bg-meta-4 cursor-pointer"
                      >
                        Previous
                      </button>
                      <span className="font-medium">
                        Page {safeAuditPage} of {totalAuditPages}
                      </span>
                      <button
                        type="button"
                        disabled={safeAuditPage >= totalAuditPages}
                        onClick={() => setAuditPage((p) => Math.min(totalAuditPages, p + 1))}
                        className="rounded border border-gray-300 px-2.5 py-1 font-medium hover:bg-gray-100 disabled:opacity-40 disabled:cursor-not-allowed dark:border-strokedark dark:hover:bg-meta-4 cursor-pointer"
                      >
                        Next
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        );
      })()}

      {/* Diff Viewer Modal */}
      {diffResults && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-3xl rounded-xl bg-white p-6 shadow-xl dark:bg-boxdark">
            <div className="mb-4 flex items-center justify-between border-b pb-3">
              <div className="flex items-center gap-2">
                <MdDifference className="text-2xl text-indigo-600" />
                <h2 className="text-lg font-bold text-black dark:text-white">
                  Changes: Active v{activeVersionNum} vs Draft v{selectedVersion} ({diffResults.length} differences)
                </h2>
              </div>
              <button
                onClick={() => setDiffResults(null)}
                className="rounded-lg p-1 text-gray-500 hover:bg-gray-100"
              >
                <MdClose className="text-xl" />
              </button>
            </div>

            {diffResults.length === 0 ? (
              <p className="py-6 text-center text-sm text-gray-500">
                No differences found between v{activeVersionNum} and v{selectedVersion}.
              </p>
            ) : (
              <div className="max-h-96 overflow-y-auto">
                <table className="w-full text-left text-sm">
                  <thead>
                    <tr className="border-b text-xs uppercase text-gray-500">
                      <th className="py-2 pr-4">Setting Key</th>
                      <th className="py-2 pr-4">Active (v{activeVersionNum})</th>
                      <th className="py-2">Draft (v{selectedVersion})</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {diffResults.map((d, i) => (
                      <tr key={i}>
                        <td className="py-2 pr-4 font-mono text-xs">{d.path}</td>
                        <td className="py-2 pr-4 text-red-600">{JSON.stringify(d.oldValue)}</td>
                        <td className="py-2 font-semibold text-green-600">{JSON.stringify(d.newValue)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            <div className="mt-5 flex justify-end">
              <button
                onClick={() => setDiffResults(null)}
                className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-200"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PricingSettingsPage;
