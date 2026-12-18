import React, { useContext, useState } from 'react';
import { UserContext } from '../../UserContext';
import { useNavigate, useParams } from 'react-router-dom';
import axios from 'axios';
import { toast } from 'react-toastify';
import ArrowBackIcon from '@mui/icons-material/ArrowBack';
import PictureAsPdfIcon from '@mui/icons-material/PictureAsPdf';
import SendIcon from '@mui/icons-material/Send';
import EditIcon from '@mui/icons-material/Edit';
import PersonOutlineIcon from '@mui/icons-material/PersonOutline';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import LocationOnOutlinedIcon from '@mui/icons-material/LocationOnOutlined';
import ElevatorOutlinedIcon from '@mui/icons-material/ElevatorOutlined';
import Inventory2OutlinedIcon from '@mui/icons-material/Inventory2Outlined';
import DescriptionOutlinedIcon from '@mui/icons-material/DescriptionOutlined';
import CheckCircleOutlineIcon from '@mui/icons-material/CheckCircleOutline';
import CloseIcon from '@mui/icons-material/Close';
import DeleteIcon from '@mui/icons-material/Delete';
import { Dialog } from '@mui/material';
import { apiPath } from '../../../apiPath';
import Loader from '../../common/Loader';
import InvoicePopup from './Invoicing';
import LinkQuotePopup from '../Quotes/LinkQuotePopup';
import { useCurrency, formatCurrency } from '../../utils/currencyUtil';
import { roundToCents } from '../../utils/moneyCalculator';
import { formatDateOnly } from '../../utils/timezoneUtil';
import { formatLabel } from '../../utils/labelUtil';

const Invoice = ({ data, notes, fetchInvoice }) => {
  const { Id } = useParams();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [openPopup, setOpenPopup] = useState(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const { symbol: currencySymbol, code: currencyCode } = useCurrency();

  const { role, userData, isAdmin } = useContext(UserContext) || {};
  const isUserAdmin = isAdmin || role === 'Admin' || userData?.role === 'Admin';

  const downloadInvoice = async () => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${apiPath}/invoice/download`,
        { Id: Id },
        {
          responseType: 'blob',
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        }
      );
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `invoice_${data?.index || Id}.pdf`);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success('Invoice PDF downloaded successfully!');
    } catch (err) {
      toast.error(err.message || 'Failed to download invoice PDF');
    } finally {
      setLoading(false);
    }
  };

  const SendInvoice = async (templateId, cc = '') => {
    setLoading(true);
    let activityData = {
      type: 'offer',
      title: `Invoice is being sent to ${data?.customer?.email || 'customer'}`,
      offer: Id,
      reference: 'admin',
      status: 'pending',
    };
    handleActivity(activityData);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${apiPath}/invoice/send`,
        {
          Id: Id,
          emailTemplateId: templateId,
          ...(cc && cc.trim() ? { cc: cc.trim() } : {}),
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {}
        }
      );
      setOpenPopup(false);
      handleActivity({
        type: 'offer',
        title: `Invoice sent successfully to ${data?.customer?.email || 'customer'}`,
        offer: Id,
        reference: 'admin',
        status: 'success',
        email: response.data,
      });
      toast.success('Invoice email sent successfully!');
      if (fetchInvoice) fetchInvoice();
    } catch (error) {
      handleActivity({
        type: 'offer',
        title: `Error sending invoice to ${data?.customer?.email || 'customer'}`,
        offer: Id,
        reference: 'admin',
        status: 'error',
        description: error.message,
      });
      toast.error(error.message || 'Failed to send invoice email');
    } finally {
      setLoading(false);
    }
  };

  const handleActivity = async (activityData) => {
    try {
      await axios.post(`${apiPath}/api/activities`, activityData);
    } catch (error) {
      console.error('Activity error:', error);
    }
  };

  const handleDeleteInvoice = async () => {
    if (!Id) return;
    setDeleting(true);
    try {
      const token = localStorage.getItem('token');
      await axios.delete(`${apiPath}/invoice/deleteInvoice/${Id}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      toast.success('Invoice moved to trash (soft-deleted)');
      setDeleteModalOpen(false);
      navigate('/invoices');
    } catch (err) {
      toast.error(err?.response?.data?.message || err?.response?.data?.msg || err.message || 'Failed to delete invoice');
    } finally {
      setDeleting(false);
    }
  };

  if (!data) {
    return (
      <div className="p-8 text-center bg-white dark:bg-boxdark rounded-2xl border border-slate-200 dark:border-strokedark">
        <p className="text-sm font-semibold text-slate-500">No invoice details found.</p>
      </div>
    );
  }

  const subTotalNum = Number(data?.subTotal) || 0;
  const totalNum = Number(data?.total) || 0;
  const paidNum = Number(data?.paid) || 0;
  const creditedNum = Number(data?.credited) || 0;
  const balanceDue = (data?.balanceDue !== undefined && !isNaN(Number(data?.balanceDue)))
    ? Math.max(Number(data.balanceDue), 0)
    : Math.max(totalNum - paidNum - creditedNum, 0);
  const discountAmount =
    data?.discountedPrice !== undefined
      ? Number(data?.discountedPrice)
      : (subTotalNum * (Number(data?.discount) || 0)) / 100;
  const isInclusive = String(data?.vat || '').toLowerCase() === 'inclusive';

  // Status Badge Colors
  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'paid':
        return 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800';
      case 'sent':
        return 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-300 border-blue-200 dark:border-blue-800';
      case 'pending':
        return 'bg-amber-50 text-amber-700 dark:bg-amber-500/10 dark:text-amber-300 border-amber-200 dark:border-amber-800';
      default:
        return 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-200 dark:border-slate-700';
    }
  };

  return (
    <div className="space-y-6">
      {loading && <Loader />}

      {/* Top Header Card */}
      <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 md:p-6 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-10 h-10 rounded-xl border border-slate-200 dark:border-strokedark flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer shadow-2xs"
            title="Go Back"
          >
            <ArrowBackIcon fontSize="small" />
          </button>
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-xl md:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                Invoice #{data?.index || '...'}
              </h1>
              <span
                className={`px-3 py-0.5 rounded-full text-xs font-black uppercase tracking-wider border ${getStatusBadge(
                  data?.Status
                )}`}
              >
                {data?.Status || 'Draft'}
              </span>
              {isInclusive ? (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-300">
                  <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                  Including VAT (Inclusive)
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black uppercase bg-blue-100 text-blue-800 dark:bg-blue-500/20 dark:text-blue-300 border border-blue-300">
                  <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                  Excluding VAT (Exclusive)
                </span>
              )}
              {data?.reference && (
                <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                  Ref: {data.reference}
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 dark:text-slate-400 mt-0.5">
              Issued on{' '}
              {data?.date
                ? new Date(data.date).toLocaleDateString('en-GB')
                : new Date().toLocaleDateString('en-GB')}
            </p>
          </div>
        </div>

        {/* Action Buttons Group */}
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            onClick={downloadInvoice}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-strokedark text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer shadow-2xs disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <PictureAsPdfIcon fontSize="small" className="text-rose-500" />
            <span>{loading ? 'Downloading...' : 'Download PDF'}</span>
          </button>

          <button
            onClick={() => setOpenPopup(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-strokedark text-slate-700 dark:text-slate-300 font-bold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer shadow-2xs"
          >
            <SendIcon fontSize="small" className="text-primary" />
            <span>{data?.Status === 'Sent' ? 'Resend Invoice' : 'Send Invoice'}</span>
          </button>

          {isUserAdmin && !data?.job && (
            <LinkQuotePopup
              type="invoice"
              quotationData={data}
              fetchInvoice={fetchInvoice}
            />
          )}

          {isUserAdmin && (
            (() => {
              const isImmutable = ['sent', 'paid', 'partially paid', 'partially_paid', 'completed', 'overdue'].includes(
                String(data?.Status || '').toLowerCase()
              );
              return isImmutable ? (
                <span title="This invoice has been sent or finalized and is legally immutable. Direct edits are disabled; please issue a Credit Note.">
                  <button
                    disabled
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-slate-200 dark:bg-slate-700 text-slate-400 dark:text-slate-500 font-bold text-xs cursor-not-allowed opacity-60"
                  >
                    <EditIcon fontSize="small" />
                    <span>Edit (Locked)</span>
                  </button>
                </span>
              ) : (
                <>
                  <button
                    onClick={() => navigate(`/invoice/${Id}`)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs shadow-sm transition-all cursor-pointer active:scale-95"
                  >
                    <EditIcon fontSize="small" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs shadow-sm transition-all cursor-pointer active:scale-95"
                  >
                    <DeleteIcon fontSize="small" />
                    <span>Delete</span>
                  </button>
                </>
              );
            })()
          )}
        </div>
      </div>

      {/* Top 4 KPI Metrics */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Subtotal {isInclusive ? '(Gross / Incl. VAT)' : '(Net / Excl. VAT)'}
          </span>
          <span className="text-xl font-black text-slate-900 dark:text-white font-mono mt-1 block">
            {formatCurrency(subTotalNum)}
          </span>
          {discountAmount > 0 ? (
            <span className="text-[11px] text-rose-600 dark:text-rose-400 font-semibold mt-1 block">
              Discount: -{formatCurrency(discountAmount)} &rarr; Net: {formatCurrency(Math.max(0, subTotalNum - discountAmount))}
            </span>
          ) : (
            <span className="text-[11px] text-slate-400 mt-1 block">
              {isInclusive ? 'Prices include VAT' : 'Before VAT calculation'}
            </span>
          )}
        </div>

        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            {isInclusive ? 'Included VAT / BTW' : 'Added VAT / BTW'}
          </span>
          <span className={`text-xl font-black font-mono mt-1 block ${isInclusive ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'}`}>
            {isInclusive ? formatCurrency(data?.btw || 0) : `+ ${formatCurrency(data?.btw || 0)}`}
          </span>
          <span className={`text-[11px] font-semibold mt-1 inline-flex items-center gap-1 ${isInclusive ? 'text-emerald-600 dark:text-emerald-400' : 'text-blue-600 dark:text-blue-400'}`}>
            {isInclusive ? '✓ Already in Subtotal' : '+ Added to total'}
          </span>
        </div>

        <div className="bg-primary/10 dark:bg-primary/20 rounded-2xl border border-primary/20 p-5 shadow-xs">
          <span className="text-[11px] font-bold text-primary uppercase tracking-wider block">
            Grand Total (Incl. VAT)
          </span>
          <span className="text-xl font-black text-primary font-mono mt-1 block">
            {formatCurrency(totalNum)}
          </span>
          <span className="text-[11px] font-bold text-primary/80 mt-1 block">
            Final payable amount
          </span>
        </div>

        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 shadow-xs">
          <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
            Amount Paid / Balance
          </span>
          <div className="flex items-baseline gap-2 mt-1 flex-wrap">
            <span className="text-xl font-black text-emerald-600 dark:text-emerald-400 font-mono">
              {formatCurrency(paidNum)}
            </span>
            {creditedNum > 0 && (
              <span className="text-xs text-amber-600 dark:text-amber-400 font-semibold">
                (Credited: {formatCurrency(creditedNum)})
              </span>
            )}
            <span className="text-xs text-slate-400 font-medium">
              / Due: {formatCurrency(balanceDue)}
            </span>
          </div>
          <div className="w-full bg-slate-100 dark:bg-slate-800 rounded-full h-1.5 mt-2">
            <div
              className="bg-emerald-500 h-1.5 rounded-full"
              style={{
                width: `${totalNum > 0 ? Math.min(((paidNum + creditedNum) / totalNum) * 100, 100) : 0}%`,
              }}
            />
          </div>
        </div>
      </div>

      {/* 2-Column Info Grid: Invoice Details & Customer Info */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Card: Invoice Information */}
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-strokedark">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <ReceiptLongIcon fontSize="small" />
            </div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Invoice Specifications
            </h3>
          </div>

          <div className="grid grid-cols-2 gap-y-3 text-xs">
            <div>
              <span className="text-slate-400 font-medium block">Financial Template</span>
              <span className="font-bold text-slate-800 dark:text-white">
                {data?.financialTemplate?.name || 'Standard Invoice'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block">VAT Scenario</span>
              <span className="font-bold text-slate-800 dark:text-white capitalize">
                {data?.vat || 'Exclusive'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block">Creation Date</span>
              <span className="font-bold text-slate-800 dark:text-white">
                {formatDateOnly(data?.createdAt)}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block">Issue Date</span>
              <span className="font-bold text-slate-800 dark:text-white">
                {data?.statutorySnapshot?.issueDateFormatted || data?.issueDateFormatted || formatDateOnly(data?.date) || 'N/A'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block">Expiry / Due Date</span>
              <span className="font-bold text-slate-800 dark:text-white">
                {data?.statutorySnapshot?.dueDateFormatted ||
                  data?.dueDateFormatted ||
                  (data?.dueDate ? formatDateOnly(data.dueDate) : '') ||
                  (data?.expire_date ? formatDateOnly(data.expire_date) : '') ||
                  '14 days after issue'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block">Package</span>
              <span className="font-bold text-slate-800 dark:text-white">
                {data?.package?.name || 'Manual / Custom'}
              </span>
            </div>
          </div>

          {data?.discount_description && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-strokedark text-xs">
              <span className="text-slate-400 font-bold block mb-0.5">Discount Applied:</span>
              <span className="font-bold text-rose-600 dark:text-rose-400">
                {data.discount_description} ({data.discount || 0}%)
              </span>
            </div>
          )}

          {data?.remark && (
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-strokedark text-xs">
              <span className="text-slate-400 font-bold block mb-0.5">Terms / Notes:</span>
              <p className="text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {data.remark}
              </p>
            </div>
          )}
        </div>

        {/* Right Card: Customer Information */}
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-6 shadow-xs space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-strokedark">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-lg bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                <PersonOutlineIcon fontSize="small" />
              </div>
              <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
                Customer & Client Details
              </h3>
            </div>

            {data?.customer?._id && (
              <button
                onClick={() => navigate(`/customers/${data.customer._id}`)}
                className="text-xs font-bold text-primary hover:underline cursor-pointer"
              >
                View Profile →
              </button>
            )}
          </div>

          {/* Customer Avatar & Main Info */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary font-black flex items-center justify-center text-sm shadow-2xs">
              {(data?.customer?.firstName?.[0] || 'C') +
                (data?.customer?.lastName?.[0] || 'U')}
            </div>
            <div>
              <h4 className="text-sm font-black text-slate-900 dark:text-white">
                {data?.customer?.salutation || ''} {data?.customer?.firstName || ''}{' '}
                {data?.customer?.lastName || ''}
              </h4>
              <span className="text-xs text-slate-400">
                {data?.customer?.email || 'No email provided'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-y-2.5 text-xs pt-1">
            <div>
              <span className="text-slate-400 font-medium block">Phone / Mobile</span>
              <span className="font-bold text-slate-800 dark:text-white">
                {data?.customer?.mobile || data?.customer?.contact || 'N/A'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block">Customer Type</span>
              <span className="font-bold text-slate-800 dark:text-white capitalize">
                {data?.customer?.typeOfCustomer || data?.customer?.type || 'Individual'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block">Language</span>
              <span className="font-bold text-slate-800 dark:text-white uppercase">
                {data?.customer?.taal || 'EN'}
              </span>
            </div>

            <div>
              <span className="text-slate-400 font-medium block">Gender</span>
              <span className="font-bold text-slate-800 dark:text-white capitalize">
                {data?.customer?.gender || 'N/A'}
              </span>
            </div>
          </div>

          {/* Customer Addresses snippet */}
          {data?.customer?.address && data?.customer?.address.length > 0 && (
            <div className="space-y-2 pt-2 border-t border-slate-100 dark:border-strokedark">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                Address Information:
              </span>
              {data.customer.address.map((addr, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-strokedark text-xs flex items-start gap-2.5"
                >
                  <LocationOnOutlinedIcon
                    fontSize="small"
                    className="text-slate-400 mt-0.5"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="font-bold text-slate-800 dark:text-white">
                      {addr.street} {addr.houseNumber} {addr.addition}, {addr.city}
                    </div>
                    <div className="text-slate-400 text-[11px] flex items-center gap-2 mt-0.5">
                      <span>{addr.country}</span>
                      {addr.floor && <span>• Floor {addr.floor}</span>}
                      {addr.hasElevator && (
                        <span className="inline-flex items-center gap-0.5 text-primary font-bold">
                          <ElevatorOutlinedIcon style={{ fontSize: 13 }} />
                          <span>Elevator</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Dynamic Extra Moving Details / Template Custom Inputs */}
      {data?.jobinput && Object.keys(data.jobinput).filter((k) => k !== '_id').length > 0 && (
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-strokedark">
            <div className="w-8 h-8 rounded-lg bg-indigo-500/10 text-indigo-600 flex items-center justify-center">
              <Inventory2OutlinedIcon fontSize="small" />
            </div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Template Specific & Moving Specifications
            </h3>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
            {Object.entries(data.jobinput)
              .filter(([key]) => key !== '_id')
              .map(([key, value]) => {
                const formattedKey = formatLabel(key) || key;
                return (
                  <div
                    key={key}
                    className="p-3 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-strokedark"
                  >
                    <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                      {formattedKey}
                    </span>
                    <span className="font-black text-xs text-slate-900 dark:text-white mt-0.5 block truncate">
                      {String(value)}
                    </span>
                  </div>
                );
              })}
          </div>
        </div>
      )}

      {/* Job Notes if linked */}
      {data?.job && (
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-6 shadow-xs space-y-4">
          <div className="flex items-center gap-2.5 pb-3 border-b border-slate-100 dark:border-strokedark">
            <div className="w-8 h-8 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center">
              <DescriptionOutlinedIcon fontSize="small" />
            </div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Job Notes
            </h3>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-strokedark space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                General Notes
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {notes?.genralNotes || 'No notes available'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-strokedark space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                For the Employee
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {notes?.employeeNotes || 'No notes available'}
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-800/40 border border-slate-200/60 dark:border-strokedark space-y-1">
              <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider block">
                For the Customer
              </span>
              <p className="text-xs text-slate-700 dark:text-slate-300 whitespace-pre-wrap">
                {notes?.customerNotes || 'No notes available'}
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Invoice Lines Table & Financial Summary */}
      <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-6 shadow-xs space-y-6">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-strokedark">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
              <ReceiptLongIcon fontSize="small" />
            </div>
            <h3 className="text-sm font-black uppercase tracking-wider text-slate-900 dark:text-white">
              Invoice Line Items ({data?.items?.length || 0})
            </h3>
          </div>
          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
            {currencyCode} ({currencySymbol})
          </span>
        </div>

        {/* Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-strokedark">
          <table className="w-full text-left text-xs text-slate-700 dark:text-slate-300">
            <thead className="bg-slate-50/90 dark:bg-slate-800/70 text-[11px] font-extrabold uppercase text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-strokedark">
              <tr>
                <th className="py-3 px-4 w-2/5">Description</th>
                <th className="py-3 px-4 text-center w-24">Quantity</th>
                <th className="py-3 px-4 text-right w-32">
                  <span>Unit Price</span>
                  <span className="normal-case text-[10px] text-slate-400 block font-normal">
                    {isInclusive ? '(Incl. VAT)' : '(Excl. VAT)'}
                  </span>
                </th>
                <th className="py-3 px-4 text-center w-24">BTW</th>
                <th className="py-3 px-4 text-right w-36">
                  <span>Line Total</span>
                  <span className="normal-case text-[10px] text-slate-400 block font-normal">
                    {isInclusive ? '(Incl. VAT)' : '(Excl. VAT)'}
                  </span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {data?.items?.map((item, index) => {
                const rawQty = item?.quantity;
                const qty = (rawQty !== undefined && rawQty !== null && rawQty !== '') ? Number(rawQty) : 0;
                const price = Number(item?.price) || 0;
                const lineTotal = item?.lineTotal !== undefined ? roundToCents(item.lineTotal) : roundToCents(qty * price);
                return (
                  <tr
                    key={index}
                    className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40"
                  >
                    <td className="py-3 px-4 font-semibold text-slate-900 dark:text-white">
                      {item?.description || 'Item description'}
                    </td>
                    <td className="py-3 px-4 text-center font-bold text-slate-600 dark:text-slate-300">
                      {qty}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-slate-600 dark:text-slate-300">
                      {formatCurrency(price)}
                    </td>
                    <td className="py-3 px-4 text-center font-bold">
                      <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px]">
                        {item?.btw !== undefined ? `${item.btw}%` : '21%'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-black text-slate-900 dark:text-white">
                      {formatCurrency(lineTotal)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Executive Billing Statement Breakdown */}
        <div className="flex flex-col md:flex-row justify-between items-start md:items-end gap-6 pt-4">
          {/* Explanatory Tax Policy Note */}
          <div className="max-w-md p-4 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200/80 dark:border-slate-700/60 text-xs">
            <div className="flex items-center gap-2 font-bold text-slate-800 dark:text-slate-200">
              <span className="text-base">{isInclusive ? '' : '➕'}</span>
              <span className="text-sm">
                {isInclusive
                  ? 'Pricing Policy: Inclusive of VAT'
                  : 'Pricing Policy: Exclusive of VAT'}
              </span>
            </div>
            <p className="text-slate-600 dark:text-slate-300 mt-1.5 leading-relaxed">
              {isInclusive
                ? `All line items and the subtotal of ${formatCurrency(subTotalNum)} already include ${formatCurrency(data?.btw || 0)} VAT/BTW. VAT is NOT added on top of the subtotal.`
                : `Line item rates are net amounts. VAT/BTW of ${formatCurrency(data?.btw || 0)} is calculated on the taxable subtotal and added on top to reach the final Grand Total.`}
            </p>
          </div>

          {/* Statement Breakdown Card */}
          <div className="w-full md:w-96 bg-gradient-to-b from-white to-slate-50/80 dark:from-boxdark dark:to-slate-900/60 rounded-2xl border border-slate-200/90 dark:border-strokedark p-5 shadow-md space-y-4">
            <div className="flex items-center justify-between pb-2 border-b border-slate-200/80 dark:border-strokedark">
              <span className="text-[10px] font-black uppercase tracking-widest text-slate-400">
                TAX INVOICE STATEMENT
              </span>
              <span className={`px-2.5 py-0.5 rounded text-[10px] font-black uppercase border ${isInclusive
                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-800'
                : 'bg-blue-50 text-blue-700 dark:bg-blue-500/20 dark:text-blue-300 border-blue-300 dark:border-blue-800'
                }`}>
                {isInclusive ? 'Pricing: Incl. VAT' : 'Pricing: Excl. VAT'}
              </span>
            </div>

            <div className="space-y-2.5 text-xs">
              <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                <span className="text-slate-500 font-medium">
                  Subtotal {isInclusive ? '(Gross / Incl. VAT)' : '(Net / Excl. VAT)'}
                </span>
                <span className="font-bold text-slate-900 dark:text-white font-mono">
                  {formatCurrency(subTotalNum)}
                </span>
              </div>

              {discountAmount > 0 && (
                <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800">
                  <span className="text-slate-500 font-medium">Discount</span>
                  <span className="font-bold font-mono text-rose-600 dark:text-rose-400">
                    - {formatCurrency(discountAmount)}
                  </span>
                </div>
              )}

              {isInclusive ? (
                <>
                  <div className="flex items-center justify-between py-1 border-b border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <span>Net Base (Excl. VAT)</span>
                    <span className="font-mono text-slate-700 dark:text-slate-300">
                      {formatCurrency(Math.max(0, roundToCents(subTotalNum - discountAmount - (Number(data?.btw) || 0))))}
                    </span>
                  </div>
                  <div className="flex items-center justify-between p-2 rounded-lg bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/50">
                    <span className="font-bold flex items-center gap-1">
                      <span>✓</span> Included VAT / BTW
                    </span>
                    <span className="font-bold font-mono">
                      {formatCurrency(data?.btw || 0)}
                    </span>
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-between p-2 rounded-lg bg-blue-50 dark:bg-blue-950/30 text-blue-800 dark:text-blue-300 border border-blue-200 dark:border-blue-800/50">
                  <span className="font-bold flex items-center gap-1">
                    <span>+</span> Added VAT / BTW
                  </span>
                  <span className="font-bold font-mono">
                    + {formatCurrency(data?.btw || 0)}
                  </span>
                </div>
              )}
            </div>

            <div className="rounded-xl bg-gradient-to-r from-slate-900 via-slate-800 to-indigo-950 text-white p-4 shadow-lg">
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-black uppercase tracking-widest text-slate-300">
                  TOTAL DUE
                </span>

              </div>
              <div className="flex items-baseline justify-between pt-1">
                <span className="text-xs text-slate-400">Total Payable</span>
                <span className="text-2xl font-black text-white font-mono tracking-tight">
                  {formatCurrency(totalNum)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Invoice Send Popup */}
      <InvoicePopup
        type="invoice"
        status={data?.Status}
        recipientEmail={data?.customer?.email || ''}
        expireDate={data?.statutorySnapshot?.dueDateFormatted || data?.dueDateFormatted || data?.dueDate || data?.expire_date}
        index={data?.index}
        date={data?.date}
        open={openPopup}
        SendInvoice={SendInvoice}
        onClose={() => setOpenPopup(false)}
      />

      <Dialog open={deleteModalOpen} onClose={() => !deleting && setDeleteModalOpen(false)} maxWidth="xs" fullWidth>
        <div className="p-6 dark:bg-boxdark dark:text-white text-center space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/50 text-rose-600 mx-auto flex items-center justify-center">
            <DeleteIcon />
          </div>
          <h3 className="text-base font-bold text-slate-900 dark:text-white">Delete Invoice?</h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Are you sure you want to move Invoice #{data?.index || 'Draft'} to trash? Administrators can restore it from Settings &gt; Trash &amp; Restore.
          </p>
          <div className="flex justify-center gap-3 pt-2">
            <button
              type="button"
              disabled={deleting}
              onClick={() => setDeleteModalOpen(false)}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-strokedark text-xs font-bold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDeleteInvoice}
              className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-sm cursor-pointer disabled:opacity-60"
            >
              {deleting ? 'Deleting...' : 'Move to Trash'}
            </button>
          </div>
        </div>
      </Dialog>
    </div>
  );
};

export default Invoice;
