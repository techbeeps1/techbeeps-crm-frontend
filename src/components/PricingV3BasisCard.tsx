import React, { useState, useEffect, useContext } from 'react';
import axios from 'axios';
import { toast } from 'react-toastify';
import { apiPath } from '../../apiPath';
import { UserContext } from '../UserContext';
import { MdAutoAwesome, MdWarning, MdCheckCircle, MdCancel } from 'react-icons/md';

interface PricingV3BasisCardProps {
  quoteId?: string;
  calculationBasis?: any;
  marginApproval?: any;
  overrideReason?: string;
  onApprovalUpdated?: (updatedApproval: any) => void;
}

const PricingV3BasisCard: React.FC<PricingV3BasisCardProps> = ({
  quoteId,
  calculationBasis,
  marginApproval,
  overrideReason,
  onApprovalUpdated,
}) => {
  const { userData, isAdmin, role }: any = useContext(UserContext) || {};
  const [loading, setLoading] = useState(false);
  const [localApproval, setLocalApproval] = useState<any>(marginApproval);
  const [decisionNotes, setDecisionNotes] = useState('');
  const [showInternalSources, setShowInternalSources] = useState(false);

  useEffect(() => {
    setLocalApproval(marginApproval);
  }, [marginApproval]);

  const activeApproval = localApproval ?? marginApproval;
  const roleLower = String(userData?.role || role || '').toLowerCase();
  const canApprove = Boolean(isAdmin || roleLower === 'admin' || roleLower === 'superadmin');

  if (!calculationBasis && !activeApproval?.required && !overrideReason) return null;

  const handleDecision = async (decision: 'APPROVE' | 'REJECT') => {
    if (!quoteId) return;
    setLoading(true);
    try {
      const res = await axios.post(
        `${apiPath}/api/pricing-v3/quotes/${quoteId}/approve-margin`,
        { decision, ...(decisionNotes.trim() ? { notes: decisionNotes.trim() } : {}) },
        { withCredentials: true }
      );
      if (res.data?.marginApproval) {
        setLocalApproval(res.data.marginApproval);
        setDecisionNotes('');
        onApprovalUpdated?.(res.data.marginApproval);
        toast.success(`Quote margin ${decision === 'APPROVE' ? 'approved' : 'rejected'}.`);
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Failed to update margin approval');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="my-3 rounded-xl border border-indigo-200 bg-indigo-50/40 p-4 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MdAutoAwesome className="text-lg text-indigo-600" />
          <h4 className="text-sm font-bold text-gray-900">Pricing Engine v3 — Calculation Basis</h4>
        </div>
        {calculationBasis?.vatTreatment && (
          <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-semibold text-indigo-800">
            VAT: {String(calculationBasis.vatTreatment).toUpperCase()} ({Math.round((calculationBasis.vatRate || 0) * 100)}%)
          </span>
        )}
      </div>

      {calculationBasis && (
        <>
          <div className="grid grid-cols-2 gap-2.5 text-xs sm:grid-cols-4">
            <div className="rounded bg-white p-2.5 border border-gray-100">
              <div className="text-gray-500">Fixed Price</div>
              <div className="font-bold text-gray-900">€{calculationBasis.fixedPriceShown}</div>
              <div className="mt-0.5 font-mono text-[10px] text-indigo-600">
                src: {calculationBasis.amountSources?.vastShow?.sourceKey || 'comm.marge'} (v{calculationBasis.amountSources?.vastShow?.version || calculationBasis.settingsVersion || 3})
              </div>
            </div>
            <div className="rounded bg-white p-2.5 border border-gray-100">
              <div className="text-gray-500">Cost Price (Ex VAT)</div>
              <div className="font-bold text-gray-900">€{calculationBasis.costPriceExclVat}</div>
              <div className="mt-0.5 font-mono text-[10px] text-indigo-600">
                src: {calculationBasis.amountSources?.kost?.sourceKey || 'arbeid.loon'} (v{calculationBasis.amountSources?.kost?.version || calculationBasis.settingsVersion || 3})
              </div>
            </div>
            <div className="rounded bg-white p-2.5 border border-gray-100">
              <div className="text-gray-500">Crew &amp; Truck</div>
              <div className="font-bold text-gray-900">
                {calculationBasis.crew} crew • {calculationBasis.trucks}× {calculationBasis.truck}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-indigo-600">
                src: {calculationBasis.amountSources?.truckCost?.sourceKey || `wagens.${calculationBasis.truck || 'bak'}`} (v{calculationBasis.amountSources?.truckCost?.version || calculationBasis.settingsVersion || 3})
              </div>
            </div>
            <div className="rounded bg-white p-2.5 border border-gray-100">
              <div className="text-gray-500">Duration</div>
              <div className="font-bold text-gray-900">
                {calculationBasis.days}d {calculationBasis.nights > 0 ? `/ ${calculationBasis.nights}n` : ''}
              </div>
              <div className="mt-0.5 font-mono text-[10px] text-indigo-600">
                src: btw.{calculationBasis.vatTreatment || 'nl'} (v{calculationBasis.settingsVersion || 3})
              </div>
            </div>
          </div>

          {Array.isArray(calculationBasis.internalBreakdown) && calculationBasis.internalBreakdown.length > 0 && (
            <div className="mt-2.5 rounded border border-indigo-100 bg-white p-2.5">
              <button
                type="button"
                onClick={() => setShowInternalSources((prev) => !prev)}
                className="flex w-full items-center justify-between text-xs font-semibold text-indigo-700 hover:text-indigo-900"
              >
                <span>
                  Internal Calculation Sources ({calculationBasis.internalBreakdown.length} amounts • v{calculationBasis.settingsVersion || 3})
                </span>
                <span>{showInternalSources ? 'Hide' : 'Show'}</span>
              </button>
              {showInternalSources && (
                <div className="mt-2 max-h-56 overflow-y-auto overflow-x-auto">
                  <table className="w-full text-left text-[11px]">
                    <thead>
                      <tr className="border-b border-gray-200 uppercase text-gray-500">
                        <th className="py-1.5 pr-2">Component</th>
                        <th className="py-1.5 pr-2 text-right">Amount</th>
                        <th className="py-1.5 pr-2 text-right">Selling</th>
                        <th className="py-1.5 pr-2">Source Key</th>
                        <th className="py-1.5 text-right">Version</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-100">
                      {calculationBasis.internalBreakdown.map((row: any) => (
                        <tr key={row.id}>
                          <td className="py-1 pr-2 font-medium text-gray-800">{row.label}</td>
                          <td className="py-1 pr-2 text-right font-mono text-gray-700">€{Number(row.amount || 0).toFixed(2)}</td>
                          <td className="py-1 pr-2 text-right font-mono text-gray-700">€{Number(row.sellingAmount || 0).toFixed(2)}</td>
                          <td className="py-1 pr-2 font-mono text-indigo-700">{row.sourceKey}</td>
                          <td className="py-1 text-right font-mono text-gray-600">{row.versionLabel || `v${row.version}`}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {overrideReason && (
        <div className="mt-2.5 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900">
          <strong>Manual Override Reason:</strong> {overrideReason}
        </div>
      )}

      {activeApproval && activeApproval.required && (
        <div className="mt-3 flex flex-col justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 p-3 sm:flex-row sm:items-center">
          <div className="text-xs text-amber-900 space-y-1">
            <div>
              <strong>Low Margin Approval ({activeApproval.status}):</strong> Achieved margin{' '}
              <strong>{activeApproval.achievedMarginPercent}%</strong> is below threshold{' '}
              <strong>{activeApproval.thresholdPercent}%</strong>.
            </div>
            {activeApproval.notes && (
              <div className="text-[11px] text-amber-800">
                <strong>Admin Note:</strong> {activeApproval.notes}
              </div>
            )}
            {activeApproval.status === 'PENDING' && !canApprove && (
              <div className="text-[11px] font-medium text-amber-800">
                Waiting for Admin approval before sending to customer.
              </div>
            )}
          </div>
          {canApprove && activeApproval.status === 'PENDING' && quoteId && (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={decisionNotes}
                onChange={(e) => setDecisionNotes(e.target.value)}
                placeholder="Approval/rejection note (optional)"
                aria-label="Margin approval note"
                className="rounded border border-amber-300 bg-white px-2.5 py-1 text-xs text-slate-800 focus:outline-none focus:border-amber-500"
              />
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDecision('APPROVE')}
                className="inline-flex items-center gap-1 rounded bg-green-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-green-700 disabled:opacity-50 cursor-pointer"
              >
                <MdCheckCircle /> Approve
              </button>
              <button
                type="button"
                disabled={loading}
                onClick={() => handleDecision('REJECT')}
                className="inline-flex items-center gap-1 rounded bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 cursor-pointer"
              >
                <MdCancel /> Reject
              </button>
            </div>
          )}
        </div>
      )}

      {Array.isArray(calculationBasis?.warnings) && calculationBasis.warnings.length > 0 && (
        <div className="mt-2.5 space-y-1">
          {calculationBasis.warnings.map((w: string, i: number) => (
            <div key={i} className="flex items-start gap-1.5 text-xs text-amber-800">
              <MdWarning className="mt-0.5 shrink-0 text-amber-600" />
              <span>{w}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export default PricingV3BasisCard;
