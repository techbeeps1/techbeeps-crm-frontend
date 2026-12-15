import React, { useContext, useEffect, useState } from 'react';
import { useForm, useFieldArray, useWatch } from 'react-hook-form';
import KeyboardBackspaceIcon from '@mui/icons-material/KeyboardBackspace';
import AddIcon from '@mui/icons-material/Add';
import DeleteOutlineIcon from '@mui/icons-material/DeleteOutline';
import RequestQuoteIcon from '@mui/icons-material/RequestQuote';
import PercentIcon from '@mui/icons-material/Percent';
import ReceiptLongIcon from '@mui/icons-material/ReceiptLong';
import { useNavigate } from 'react-router-dom';
import { apiPath } from '../../../apiPath';
import axios from 'axios';
import { toast } from 'react-toastify';
import { UserContext } from '../../UserContext';
import SearchableClientSelect from '../../components/SearchableClientSelect';
import { useCurrency, formatCurrency } from '../../utils/currencyUtil';
import { formatLabel, formatDynamicFieldLabel } from '../../utils/labelUtil';
import { getStandardTaxOptions, resolveTaxRate } from '../../utils/taxCatalog';
import { calculateCommercialTotals } from '../../utils/moneyCalculator';
import { getDefaultVatBasis, getAvailableSettings } from '../../utils/availableSettingsCache';

const NewOffer = ({ display, job, onclose }) => {
  const { id } = useContext(UserContext);
  const { symbol: currencySymbol } = useCurrency();
  const queryParams = new URLSearchParams(location.search);
  const type = queryParams.get('type');

  const [packageList, setPackage] = useState([]);
  const [packageScope, setPackageScope] = useState(''); // 'hourly' | 'fixed_price' | 'without_job'
  const [packageLoading, setPackageLoading] = useState(false);
  const [templateList, setTemplate] = useState([]);
  const [vatSelected, setVatSelected] = useState('exclusive');
  const [vatTouched, setVatTouched] = useState(false);
  const [dynamicTaxes, setDynamicTaxes] = useState([]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    axios
      .get(`${apiPath}/api/sale_group?type=tax`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      })
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setDynamicTaxes(
          list.map((t) => ({
            id: t._id || t.name,
            code: String(t.percentage ?? t.rate ?? 0),
            label: t.name || t.title || `${t.percentage ?? 0}%`,
          }))
        );
      })
      .catch(() => {
        toast.error('Failed to load Tax (VAT) rates from Settings');
      });
  }, []);

  const taxDropdownOptions = dynamicTaxes;

  useEffect(() => {
    let mounted = true;
    getDefaultVatBasis().then((basis) => {
      if (mounted && !vatTouched) {
        setVatSelected(basis);
      }
    });
    return () => { mounted = false; };
  }, []);
  const [salesgroup, setSales] = useState([]);
  const [inputField, setInputFields] = useState([]);
  const [customer, setcustomer] = useState([]);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sendEmail, setSendEmail] = useState(true);

  const handleVatSelect = (type) => {
    setVatTouched(true);
    setVatSelected(type);
  };

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    defaultValues: {
      Status: 'Sent',
      items: [
        { salesgroup: '', description: '', quantity: 1, btw: '', price: 0 },
      ],
      discount: 0,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'items',
  });

  const items = useWatch({ control, name: 'items' }) || [];
  const discountPercentage = useWatch({ control, name: 'discount' }) || 0;
  const selectedTemplate = watch('financialTemplate') || '';
  const selectedCustomerValue = watch('customer') || '';

  // Register hidden customer input for validation tracking
  useEffect(() => {
    register('customer', { required: 'Client selection is required' });
  }, [register]);

  // Calculations (Authoritative EXEC-20 Engine)
  const calcResult = calculateCommercialTotals({
    items: items || [],
    vat: vatSelected,
    discount: discountPercentage,
  });

  const subtotal = calcResult.subTotal;
  const discountAmount = calcResult.discountedPrice;
  const discountedSubtotal = subtotal - discountAmount;
  const isInclusive = vatSelected === 'inclusive';
  const taxTotal = calcResult.totalVat;
  const total = calcResult.total;

  const navigate = useNavigate();

  const handleClient = async () => {
    try {
      const response = await axios.get(apiPath + '/customer/customerList');
      setcustomer(response.data.customers || []);
      if (job && job.customer) {
        setValue('customer', job.customer._id, { shouldValidate: true });
      }
    } catch (error) {
      console.error('Error fetching customers:', error);
    }
  };

  const getPackageTypeLabel = (pkg) => {
    if (!pkg) return '';
    const raw = pkg.priceAgree || (pkg.name && /hour/i.test(pkg.name) ? 'onhourly_basis' : 'fixed_price');
    return formatLabel(raw) || 'Fixed Price';
  };

  const loadPackages = async (scope = 'without_job', targetPkg = null) => {
    try {
      setPackageLoading(true);
      setPackageScope(scope);
      let endpoint = `${apiPath}/api/packages`;
      if (scope === 'hourly') {
        endpoint += '?withJob=true&priceAgree=hourly';
      } else if (scope === 'fixed_price') {
        endpoint += '?withJob=true&priceAgree=fixed_price';
      } else if (scope === 'without_job') {
        endpoint += '?withJob=false';
      }

      const response = await axios.get(endpoint);
      let list = Array.isArray(response.data) ? response.data : [];

      if (scope === 'without_job') {
        list = list.filter((p) => !p.type_job || p.type_job === 'Manual/No job');
      }

      const targetId = targetPkg ? String(targetPkg._id || targetPkg) : null;
      if (targetId) {
        const found = list.some((p) => String(p._id) === targetId);
        if (!found) {
          const pkgObj =
            typeof targetPkg === 'object' && targetPkg.name
              ? targetPkg
              : { _id: targetId, name: targetPkg.name || 'Selected Package' };
          list = [pkgObj, ...list];
        }
        setValue('package', targetId, { shouldValidate: true });
      } else {
        const currentVal = watch('package');
        if (currentVal && !list.some((p) => String(p._id) === String(currentVal))) {
          setValue('package', '');
        }
      }
      setPackage(list);
    } catch (error) {
      console.error('Error fetching package:', error.message);
    } finally {
      setPackageLoading(false);
    }
  };

  const handlesalesgroup = async () => {
    try {
      const response = await axios.get(
        apiPath + '/api/sale_group?type=salesGroup'
      );
      setSales(response.data || []);
    } catch (error) {
      console.error('Error fetching sales group:', error.message);
    }
  };

  const handleAllinputs = async () => {
    if (!selectedTemplate) return;
    try {
      const response = await axios.get(
        `${apiPath}/api/input?inputFor=Template&name=${selectedTemplate}`
      );
      setInputFields(response.data[0]?.extraFields || []);
    } catch (err) {
      console.error(err);
    }
  };

  const handletemplate = async () => {
    try {
      const response = await axios.get(apiPath + '/api/templates?type=quote');
      setTemplate(response.data || []);
    } catch (error) {
      console.error('Error fetching templates:', error.message);
    }
  };

  useEffect(() => {
    if (selectedTemplate) {
      handleAllinputs();
    }
  }, [selectedTemplate]);

  useEffect(() => {
    handleClient();
    handletemplate();
    handlesalesgroup();

    let initialScope = 'without_job';
    if (job) {
      const pkgAgree = String(job.package?.priceAgree || job.priceAgree || '').toLowerCase();
      if (pkgAgree.includes('hour')) {
        initialScope = 'hourly';
      } else {
        initialScope = 'fixed_price';
      }
      loadPackages(initialScope, job.package);
    } else {
      loadPackages('without_job');
    }
  }, [job]);

  function restructureData(inputData) {
    const jobinput = {};
    const result = Object.keys(inputData).reduce((acc, key) => {
      if (key.startsWith('jobinput_')) {
        const newKey = key.replace('jobinput_', '');
        jobinput[newKey] = inputData[key];
      } else {
        acc[key] = inputData[key];
      }
      return acc;
    }, {});
    result.jobinput = jobinput;
    return result;
  }

  const handleInvoice = async (data) => {
    setIsSubmitting(true);
    let joblinkData = {};
    if (job) {
      joblinkData = {
        job: job._id,
        package: data.package || job.package?._id,
      };
    }
    let finalData = restructureData(data);
    try {
      const response = await axios.post(apiPath + '/finance/add', {
        ...finalData,
        ...joblinkData,
      });
      if (response.data?.emailDispatch?.success) {
        toast.success(`Quotation #${response.data?.index || ''} created & email notification sent to client!`);
      } else if (response.data?.emailDispatch && !response.data?.emailDispatch?.success) {
        toast.warning(`Quotation created, but email notification could not be sent: ${response.data.emailDispatch.message || 'Check client email'}`);
      } else {
        toast.success('Offer quotation created successfully');
      }
      if (display === 'none') {
        onclose && onclose();
      } else {
        navigate(-1);
      }
      if (job) {
        updateJobSchedule(job._id, {
          status: 'First Contact',
          offer: response.data?._id,
        });
      }
      return response.data;
    } catch (error) {
      console.error('Error creating offer:', error);
      const serverMsg =
        error.response?.data?.message ||
        error.response?.data?.msg ||
        error.message ||
        'Failed to create quotation';
      toast.error(serverMsg);
    } finally {
      setIsSubmitting(false);
    }
  };

  const updateJobSchedule = async (jobId, updatedData) => {
    try {
      await axios.put(
        `${apiPath}/api/job-schedule/${jobId}`,
        updatedData
      );
    } catch (error) {
      console.error(
        'Error updating job schedule:',
        error.response ? error.response.data : error.message
      );
    }
  };

  const onSubmit = (data) => {
    if (Boolean(data?.manualOverride) && !String(data?.overrideReason || '').trim()) {
      toast.error('Per-job manual override requires an explanation/reason.');
      return;
    }
    const missingReasonIdx = (data?.items || []).findIndex(
      (it) => Boolean(it?.manualOverride) && !String(it?.manualReason || '').trim()
    );
    if (missingReasonIdx !== -1) {
      toast.error(`Line ${missingReasonIdx + 1}: Manual override requires an explanation/reason.`);
      return;
    }

    let finalData = {
      ...data,
      sendEmail,
      Status: sendEmail ? (data.Status === 'Draft' ? 'Sent' : data.Status) : (data.Status || 'Draft'),
      btw: taxTotal.toFixed(2),
      discountedPrice: discountAmount.toFixed(2),
      vat: vatSelected,
      subTotal: subtotal.toFixed(2),
      total: total.toFixed(2),
      contactPerson: id,
    };
    handleInvoice(finalData);
  };

  const isModalView = display === 'none';

  return (
    <div
      className={
        !isModalView
          ? 'max-w-7xl w-full mx-auto p-4 sm:p-8 my-4 sm:my-6 bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-xl transition-all text-slate-800 dark:text-white'
          : 'bg-white dark:bg-boxdark p-4 sm:p-6 text-slate-800 dark:text-white w-full'
      }
    >
      {/* Header Banner */}
      <div className="flex items-center justify-between pb-6 mb-6 border-b border-slate-200 dark:border-strokedark">
        <div className="flex items-center gap-3">
          {!isModalView && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="p-2 rounded-xl border border-slate-200 dark:border-strokedark bg-slate-50 dark:bg-meta-4 text-slate-600 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
              title="Go back"
            >
              <KeyboardBackspaceIcon />
            </button>
          )}
          <div>
            <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight flex items-center gap-2">
              <RequestQuoteIcon className="text-primary" />
              New Offer Proposal
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Fill out client details, line items, and VAT details to generate quotation
            </p>
          </div>
        </div>
        <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-primary/10 text-primary border border-primary/20">
          Draft Proposal
        </span>
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
        {/* General Information Card */}
        <div className="bg-slate-50/60 dark:bg-meta-4/20 p-5 sm:p-6 rounded-2xl border border-slate-200/80 dark:border-strokedark space-y-4">
          <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <ReceiptLongIcon fontSize="small" className="text-primary" />
            General Information
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
            {/* Searchable Client Field */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                Client <span className="text-rose-500">*</span>
              </label>
              <SearchableClientSelect
                customerList={customer}
                value={selectedCustomerValue}
                onChange={(val) => setValue('customer', val, { shouldValidate: true })}
                disabled={!!job}
                error={!!errors.customer}
              />
              {errors.customer && (
                <p className="text-rose-500 text-xs mt-1 font-medium">
                  {errors.customer.message}
                </p>
              )}
            </div>

            {/* Package */}
            <div>
              <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase">
                  Package <span className="text-rose-500">*</span>
                </label>
                {(() => {
                  const selectedPkgId = watch('package');
                  const selectedPkg = packageList.find((p) => String(p._id) === String(selectedPkgId));
                  const displayBadge = selectedPkg
                    ? getPackageTypeLabel(selectedPkg)
                    : (packageScope === 'hourly'
                      ? 'Hourly Basis'
                      : packageScope === 'fixed_price'
                        ? 'Fixed Price'
                        : packageScope === 'without_job'
                          ? 'Manual / No Job'
                          : 'Hourly / Fixed Rate');
                  return (
                    <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-600 dark:bg-meta-4 dark:text-slate-300 border border-slate-200 dark:border-strokedark">
                      {displayBadge}
                    </span>
                  );
                })()}
              </div>
              <div className="relative">
                <select
                  className={`w-full rounded-xl border ${errors.package ? 'border-rose-500 focus:ring-rose-500/20' : 'border-slate-300 dark:border-slate-600'
                    } bg-white dark:bg-boxdark px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium`}
                  {...register('package', { required: 'Package selection is required' })}
                  value={watch('package') || ''}
                  onChange={(e) => setValue('package', e.target.value, { shouldValidate: true })}
                  disabled={packageLoading}
                >
                  <option value="">{packageLoading ? 'Loading packages...' : 'Select Package'}</option>
                  {packageList.map((item, index) => {
                    const priceTypeLabel = getPackageTypeLabel(item);
                    return (
                      <option key={item._id || index} value={item._id}>
                        {item.name} ({priceTypeLabel})
                      </option>
                    );
                  })}
                </select>
              </div>
              {errors.package && (
                <p className="text-rose-500 text-xs mt-1 font-medium">
                  {errors.package.message}
                </p>
              )}
            </div>

            {/* Date */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                Issue Date <span className="text-rose-500">*</span>
              </label>
              <input
                type="date"
                defaultValue={new Date().toISOString().split('T')[0]}
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                {...register('date', { required: 'Date is required' })}
              />
              {errors.date && (
                <p className="text-rose-500 text-xs mt-1 font-medium">{errors.date.message}</p>
              )}
            </div>

            {/* Expiry Date (if job) */}
            {job && (
              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                  Expiry Date <span className="text-rose-500">*</span>
                </label>
                <input
                  type="date"
                  className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                  {...register('expire_date', { required: 'Expiry date is required' })}
                />
                {errors.expire_date && (
                  <p className="text-rose-500 text-xs mt-1 font-medium">
                    {errors.expire_date.message}
                  </p>
                )}
              </div>
            )}

            {/* Financial Template */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                Financial Template <span className="text-rose-500">*</span>
              </label>
              <select
                className={`w-full rounded-xl border ${errors.financialTemplate ? 'border-rose-500 focus:ring-rose-500/20' : 'border-slate-300 dark:border-slate-600'
                  } bg-white dark:bg-boxdark px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium`}
                {...register('financialTemplate', { required: 'Template is required' })}
              >
                <option value="">Select Template</option>
                {templateList.map((item, index) => (
                  <option key={index} value={item._id}>
                    {item.name}
                  </option>
                ))}
              </select>
              {errors.financialTemplate && (
                <p className="text-rose-500 text-xs mt-1 font-medium">
                  {errors.financialTemplate.message}
                </p>
              )}
            </div>

            {/* Reference */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                Reference Code
              </label>
              <input
                type="text"
                placeholder="e.g. REF-2026-001"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                {...register('reference')}
              />
            </div>

            {/* Status */}
            <div>
              <label className="block text-xs font-bold text-slate-700 dark:text-slate-300 uppercase mb-1.5">
                Proposal Status <span className="text-rose-500">*</span>
              </label>
              <select
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all font-medium"
                {...register('Status', {
                  required: 'Status is required',
                  onChange: (e) => {
                    const newStatus = e.target.value;
                    if (newStatus === 'Sent') {
                      setSendEmail(true);
                    } else if (newStatus === 'Draft') {
                      setSendEmail(false);
                    }
                  }
                })}
              >
                <option value="Sent">Sent (Email Notification Dispatched)</option>
                <option value="Draft">Draft (Internal Only - No Email)</option>
                <option value="Pending">Pending</option>
              </select>
            </div>
          </div>
        </div>

        {/* Dynamic Template Inputs Section */}
        {selectedTemplate && inputField && inputField.length > 0 && (
          <div className="bg-blue-50/50 dark:bg-blue-950/20 p-5 rounded-2xl border border-blue-100 dark:border-blue-900/40 space-y-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-blue-700 dark:text-blue-400">
              Template Specific Fields ({templateList.find((t) => t._id === selectedTemplate)?.name || selectedTemplate})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {inputField.map((field, index) => {
                const displayLabel = formatDynamicFieldLabel(field.label, field.name);
                return (
                  <div key={index}>
                    <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                      {displayLabel} {field.required && <span className="text-rose-500">*</span>}
                    </label>
                    <input
                      {...register(`jobinput_${field.name}`, { required: field.required })}
                      placeholder={displayLabel}
                      type={field.type || 'text'}
                      className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3.5 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-500 transition-all font-medium"
                    />
                    {errors[`jobinput_${field.name}`] && (
                      <p className="text-rose-500 text-xs mt-1 font-medium">Field is required</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* VAT & Business Rule Options */}
        <div className="bg-slate-50/60 dark:bg-meta-4/20 p-5 rounded-2xl border border-slate-200/80 dark:border-strokedark flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div>
            <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 mb-2">
              VAT Pricing Model
            </label>
            <div className="inline-flex rounded-xl p-1 bg-slate-200/80 dark:bg-slate-700/60 border border-slate-300 dark:border-slate-600">
              <button
                type="button"
                onClick={() => handleVatSelect('inclusive')}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${vatSelected === 'inclusive'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                Including VAT
              </button>
              <button
                type="button"
                onClick={() => handleVatSelect('exclusive')}
                className={`px-4 py-2 text-xs font-bold rounded-lg transition-all ${vatSelected === 'exclusive'
                    ? 'bg-primary text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                  }`}
              >
                Excluding VAT
              </button>
            </div>
          </div>

          <div className="flex items-center gap-2 pt-2 sm:pt-0">
            <input
              type="checkbox"
              id="ignoreRules"
              {...register('ignoreRules')}
              className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/20 accent-primary"
            />
            <label htmlFor="ignoreRules" className="text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              Ignore rules with a count of 0
            </label>
          </div>
        </div>

        {/* Line Items Container */}
        <div className="bg-slate-50/60 dark:bg-meta-4/20 p-5 rounded-2xl border border-slate-200/80 dark:border-strokedark space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Itemized Proposal Items
            </h2>
            <span className="text-xs text-slate-400">
              {fields.length} line item{fields.length !== 1 ? 's' : ''}
            </span>
          </div>

          {/* Desktop Column Header */}
          <div className="hidden md:grid grid-cols-12 gap-3 pb-2 border-b border-slate-200 dark:border-strokedark text-xs font-bold text-slate-500 uppercase tracking-wider">
            <div className="col-span-3">Sales Group *</div>
            <div className="col-span-3">Description</div>
            <div className="col-span-1">Qty</div>
            <div className="col-span-2">BTW (Tax)</div>
            <div className="col-span-2">Price ({currencySymbol})</div>
            <div className="col-span-1 text-center">Remove</div>
          </div>

          {/* Item Rows */}
          <div className="space-y-3">
            {fields.map((item, index) => (
              <div
                key={item.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 items-center bg-white dark:bg-boxdark p-3.5 rounded-xl border border-slate-200/90 dark:border-strokedark shadow-sm"
              >
                {/* Sales group */}
                <div className="col-span-1 md:col-span-3">
                  <label className="md:hidden text-xs font-bold text-slate-500 uppercase mb-1 block">
                    Sales Group *
                  </label>
                  <select
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3 py-2 text-sm focus:outline-none focus:border-primary font-medium"
                    {...register(`items.${index}.salesgroup`, {
                      required: 'Sales group is required',
                    })}
                  >
                    <option value="">Select Group</option>
                    {salesgroup?.map((sg, idx) => (
                      <option key={idx} value={sg._id}>
                        {sg.name}
                      </option>
                    ))}
                  </select>
                  {errors?.items?.[index]?.salesgroup && (
                    <p className="text-rose-500 text-xs mt-1">
                      {errors.items[index].salesgroup.message}
                    </p>
                  )}
                </div>

                {/* Description */}
                <div className="col-span-1 md:col-span-3">
                  <label className="md:hidden text-xs font-bold text-slate-500 uppercase mb-1 block">
                    Description
                  </label>
                  <input
                    type="text"
                    placeholder="Item details or specification..."
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3 py-2 text-sm focus:outline-none focus:border-primary font-medium"
                    {...register(`items.${index}.description`)}
                  />
                </div>

                {/* Quantity */}
                <div className="col-span-1 md:col-span-1">
                  <label className="md:hidden text-xs font-bold text-slate-500 uppercase mb-1 block">
                    Quantity
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="1"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3 py-2 text-sm focus:outline-none focus:border-primary font-medium"
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => {
                      if (e.key === '+' || e.key === '-' || e.key === 'e') {
                        e.preventDefault();
                      }
                    }}
                    {...register(`items.${index}.quantity`, { valueAsNumber: true })}
                  />
                </div>

                {/* BTW Tax */}
                <div className="col-span-1 md:col-span-2">
                  <label className="md:hidden text-xs font-bold text-slate-500 uppercase mb-1 block">
                    BTW (Tax %)
                  </label>
                  <select
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3 py-2 text-sm focus:outline-none focus:border-primary font-medium"
                    {...register(`items.${index}.btw`)}
                  >
                    <option value="">Select %</option>
                    {taxDropdownOptions.map((tax) => (
                      <option key={tax.id} value={tax.code}>
                        {tax.label}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Price */}
                <div className="col-span-1 md:col-span-2">
                  <label className="md:hidden text-xs font-bold text-slate-500 uppercase mb-1 block">
                    Price
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    placeholder="0"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-2.5 py-2 text-sm focus:outline-none focus:border-primary font-medium"
                    onFocus={(e) => e.target.select()}
                    onKeyDown={(e) => {
                      if (e.key === '+' || e.key === '-' || e.key === 'e') {
                        e.preventDefault();
                      }
                    }}
                    {...register(`items.${index}.price`, { valueAsNumber: true })}
                  />
                </div>

                {/* Remove button */}
                <div className="col-span-1 md:col-span-1 flex items-center justify-end md:justify-center">
                  <button
                    type="button"
                    onClick={() => remove(index)}
                    className="p-2 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors shrink-0"
                    title="Remove Item"
                  >
                    <DeleteOutlineIcon fontSize="small" />
                  </button>
                </div>

                {/* Line Options strip (separate row so it never overlaps Price) */}
                <div className="col-span-1 md:col-span-12 flex flex-wrap items-center gap-5 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300 cursor-pointer select-none" title="Allow customer to toggle this line on/off">
                    <input
                      type="checkbox"
                      aria-label={`Item ${index + 1} Optional`}
                      className="rounded border-slate-300 text-primary focus:ring-primary/20 cursor-pointer"
                      {...register(`items.${index}.isOptional`)}
                    />
                    <span>Optional item (customer can toggle)</span>
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-700 dark:text-amber-400 cursor-pointer select-none" title="Manual price override (reason required)">
                    <input
                      type="checkbox"
                      aria-label={`Item ${index + 1} Manual Override`}
                      className="rounded border-slate-300 text-amber-600 focus:ring-amber-500/20 cursor-pointer"
                      {...register(`items.${index}.manualOverride`)}
                    />
                    <span>Override line price (reason required)</span>
                  </label>
                </div>
                {Boolean(watch(`items.${index}.manualOverride`)) && (
                  <div className="col-span-1 md:col-span-12 pt-2 border-t border-amber-100 dark:border-slate-800">
                    <label className="block text-[11px] font-semibold text-amber-700 dark:text-amber-400 mb-1">
                      Manual Override Reason *
                    </label>
                    <input
                      type="text"
                      placeholder="Explain why this line item price was manually overridden..."
                      aria-label={`Item ${index + 1} Manual Override Reason`}
                      className="w-full rounded-lg border border-amber-300 bg-amber-50/40 dark:bg-boxdark px-3 py-1.5 text-xs focus:outline-none focus:border-amber-500"
                      {...register(`items.${index}.manualReason`, {
                        validate: (val) =>
                          !watch(`items.${index}.manualOverride`) ||
                          Boolean(String(val || '').trim()) ||
                          'Override reason is required',
                      })}
                    />
                    {errors?.items?.[index]?.manualReason && (
                      <p className="text-rose-500 text-xs mt-1 font-medium">
                        {errors.items[index].manualReason.message}
                      </p>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>

          {/* Add item button */}
          <button
            type="button"
            onClick={() =>
              append({
                salesgroup: '',
                description: '',
                quantity: 1,
                btw: '',
                price: 0,
                isOptional: false,
                enabled: true,
              })
            }
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 border-2 border-dashed border-primary/40 text-primary hover:bg-primary/5 rounded-xl px-5 py-2.5 text-sm font-semibold transition-all"
          >
            <AddIcon fontSize="small" />
            <span>Add Item Row</span>
          </button>
        </div>

        {/* Summary Card */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 bg-slate-50/60 dark:bg-meta-4/20 p-5 rounded-2xl border border-slate-200/80 dark:border-strokedark">
          {/* Discount details */}
          <div className="space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
              <PercentIcon fontSize="small" className="text-primary" />
              Discount Adjustments
            </h3>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Discount Reason / Note
              </label>
              <input
                type="text"
                placeholder="e.g. Seasonal Promotion"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3.5 py-2 text-sm focus:outline-none focus:border-primary font-medium"
                {...register('discount_description')}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Discount Percentage (%)
              </label>
              <input
                type="number"
                min="0"
                max="100"
                step="any"
                placeholder="0"
                className="w-full rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-boxdark px-3.5 py-2 text-sm focus:outline-none focus:border-primary font-medium"
                onFocus={(e) => e.target.select()}
                onKeyDown={(e) => {
                  if (e.key === '+' || e.key === '-' || e.key === 'e') {
                    e.preventDefault();
                  }
                }}
                {...register('discount', { valueAsNumber: true, min: 0, max: 100 })}
              />
            </div>

            <div className="pt-3 border-t border-slate-200 dark:border-strokedark space-y-2">
              <label className="inline-flex items-center gap-2 text-xs font-bold text-amber-700 dark:text-amber-400 cursor-pointer select-none">
                <input
                  type="checkbox"
                  aria-label="Per-Job Manual Price Override"
                  className="h-4 w-4 rounded border-amber-400 text-amber-600 focus:ring-amber-500/20 cursor-pointer"
                  {...register('manualOverride')}
                />
                <span>Per-Job Manual Override (Reason Required)</span>
              </label>

              {Boolean(watch('manualOverride')) && (
                <div>
                  <label className="block text-xs font-semibold text-amber-700 dark:text-amber-400 mb-1">
                    Override Reason <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="Explain why this quotation price or configuration is overridden..."
                    aria-label="Per-Job Override Reason"
                    className={`w-full rounded-xl border ${
                      errors.overrideReason ? 'border-rose-500' : 'border-amber-300'
                    } bg-amber-50/40 dark:bg-boxdark px-3.5 py-2 text-sm focus:outline-none focus:border-amber-500 font-medium`}
                    {...register('overrideReason', {
                      validate: (val) =>
                        !watch('manualOverride') ||
                        Boolean(String(val || '').trim()) ||
                        'Override reason is required when manual override is enabled',
                    })}
                  />
                  {errors.overrideReason && (
                    <p className="text-rose-500 text-xs mt-1 font-medium">
                      {errors.overrideReason.message}
                    </p>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Financial Totals */}
          <div className="bg-white dark:bg-boxdark p-4 rounded-xl border border-slate-200 dark:border-strokedark space-y-3">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Financial Breakdown
            </h3>

            <div className="space-y-2 text-sm">
              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Subtotal ({isInclusive ? 'Incl. VAT' : 'Excl. VAT'}):</span>
                <span className="font-semibold text-slate-900 dark:text-white">
                  {formatCurrency(subtotal)}
                </span>
              </div>

              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>Discount ({discountPercentage}%):</span>
                <span className="font-semibold text-rose-600">
                  - {formatCurrency(discountAmount)}
                </span>
              </div>

              <div className="flex justify-between text-slate-600 dark:text-slate-300">
                <span>{isInclusive ? 'Included Tax (BTW):' : 'Total Tax (BTW):'}</span>
                <span className={`font-semibold ${isInclusive ? 'text-emerald-600' : 'text-blue-600'}`}>
                  {isInclusive ? formatCurrency(taxTotal) : `+ ${formatCurrency(taxTotal)}`}
                </span>
              </div>

              <div className="pt-2 border-t border-slate-200 dark:border-strokedark flex justify-between items-center">
                <span className="text-base font-extrabold text-slate-900 dark:text-white">
                  Grand Total (Incl. VAT):
                </span>
                <span className="text-2xl font-black text-primary dark:text-blue-400">
                  {formatCurrency(total)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Email Notification Option Banner */}
        <div className="flex items-center gap-3 p-4 rounded-xl bg-primary/5 dark:bg-primary/10 border border-primary/20">
          <input
            type="checkbox"
            id="sendEmailCheckbox"
            checked={sendEmail}
            onChange={(e) => {
              const checked = e.target.checked;
              setSendEmail(checked);
              setValue('Status', checked ? 'Sent' : 'Draft');
            }}
            className="h-4 w-4 rounded border-slate-300 text-primary focus:ring-primary/20 cursor-pointer"
          />
          <label htmlFor="sendEmailCheckbox" className="text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 cursor-pointer">
            Send quotation notification email with PDF proposal to client upon submission
          </label>
        </div>

        {/* Submit Actions */}
        <div className="flex items-center justify-end gap-3 pt-2">
          {!isModalView && (
            <button
              type="button"
              onClick={() => navigate(-1)}
              className="px-5 py-2.5 text-sm font-semibold rounded-xl border border-slate-200 dark:border-strokedark text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-700 transition-all"
            >
              Cancel
            </button>
          )}

          <button
            type="submit"
            disabled={isSubmitting}
            className="px-6 py-2.5 text-sm font-bold rounded-xl bg-primary hover:bg-primary/90 text-white shadow-md hover:shadow-lg transition-all active:scale-[0.98] disabled:opacity-50"
          >
            {isSubmitting ? 'Preparing Proposal...' : (sendEmail ? 'Submit & Send Quotation' : 'Save as Draft')}
          </button>
        </div>
      </form>
    </div>
  );
};

export default NewOffer;
