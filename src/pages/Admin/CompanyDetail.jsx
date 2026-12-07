import React, { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { apiPath } from '../../../apiPath';
import { toast } from 'react-toastify';
import axios from 'axios';
import Loader from '../../common/Loader';
import {
  MdOutlineBusiness,
  MdLocationOn,
  MdMap,
  MdPublic,
  MdEmail,
  MdPhone,
  MdLanguage,
  MdReceiptLong,
  MdFactCheck,
  MdConfirmationNumber,
  MdSave,
  MdCheckCircleOutline,
  MdInfoOutline
} from 'react-icons/md';

const CompanySettings = () => {
  const { register, handleSubmit, reset, setValue, watch, formState: { errors } } = useForm();
  const [loading, setLoading] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [pendingData, setPendingData] = useState(null);
  const [countryList, setCountryList] = useState([]);
  const logoUrlValue = watch('logoUrl');
  const countryValue = watch('companyCountry');

  useEffect(() => {
    if (!countryValue || countryList.length === 0) return;
    const exact = countryList.find((c) => c.name === countryValue);
    if (exact) return;
    const norm = String(countryValue).trim().toLowerCase();
    const isNlAlias = (val) => ['netherlands', 'the netherlands', 'nederland', 'nl'].includes(val);
    const fuzzy = countryList.find((c) => {
      const cName = String(c.name || '').trim().toLowerCase();
      const cCode = String(c.code || '').trim().toLowerCase();
      return (
        cName === norm ||
        (cCode && cCode === norm) ||
        (isNlAlias(norm) && (isNlAlias(cName) || cCode === 'nl')) ||
        `${c.name}${c.code ? ` (${c.code})` : ''}`.toLowerCase() === norm ||
        cName.startsWith(norm)
      );
    });
    if (fuzzy) {
      setValue('companyCountry', fuzzy.name);
    }
  }, [countryList, countryValue, setValue]);

  const notify = (message) => toast.success(message);
  const notifyError = (message) =>
    toast.error(message, {
      autoClose: 2000,
    });

  useEffect(() => {
    const fetchCountries = async () => {
      try {
        const res = await axios.get(`${apiPath}/api/sale_group?type=country`, { withCredentials: true });
        if (Array.isArray(res.data)) {
          setCountryList(res.data);
          const curCountry = watch('companyCountry');
          if (curCountry) {
            setValue('companyCountry', curCountry);
          }
        }
      } catch (e) {
        console.error('Failed to fetch countries:', e);
      }
    };
    fetchCountries();
  }, [setValue, watch]);

  useEffect(() => {
    const fetchCompanyDetails = async () => {
      setLoading(true);
      try {
        const res = await axios.get(`${apiPath}/api/company-details`, { withCredentials: true });
        reset(res.data);
      } catch (error) {
        console.error('Error fetching company details:', error);
        notifyError(error.message);
      } finally {
        setLoading(false);
      }
    };

    fetchCompanyDetails();
  }, [reset]);

  const handleFormSubmit = (data) => {
    const validateLength = (value, min, max) => {
      const trimmed = (value || '').trim();
      return trimmed.length >= min && trimmed.length <= max;
    };

    if (!validateLength(data.companyName, 2, 55)) {
      notifyError('Company Name must be between 2 and 55 characters.');
      return;
    }

    if (!validateLength(data.companyAddress, 2, 55)) {
      notifyError('Company Address must be between 2 and 55 characters.');
      return;
    }

    if (!validateLength(data.companyState, 2, 55)) {
      notifyError('Company State must be between 2 and 55 characters.');
      return;
    }

    if (!validateLength(data.companyEmail, 5, 55)) {
      notifyError('Company Email must be between 5 and 55 characters.');
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test((data.companyEmail || '').trim())) {
      notifyError('Please enter a valid Company Email.');
      return;
    }

    if (!/^[+\d\s()-]{7,20}$/.test((data.companyPhone || '').trim()) || (data.companyPhone || '').replace(/\D/g, '').length < 7) {
      notifyError('Company Phone must contain at least 7 digits.');
      return;
    }

    if (!validateLength(data.companyWebsite, 5, 55)) {
      notifyError('Company Website must be between 5 and 55 characters.');
      return;
    }

    if (!/^[a-zA-Z0-9]{8,20}$/.test((data.companyTaxNumber || '').trim())) {
      notifyError('Company Tax Number must be 8 to 20 characters and alphanumeric.');
      return;
    }

    if (!validateLength(data.companyVatNumber, 8, 15)) {
      notifyError('Company VAT Number must be between 8 and 15 characters.');
      return;
    }

    if (!validateLength(data.companyRegNumber, 6, 25)) {
      notifyError('Company Register Number must be between 6 and 25 characters.');
      return;
    }

    setPendingData(data);
    setShowConfirmModal(true);
  };

  const handleLogoUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingLogo(true);
    try {
      const formData = new FormData();
      formData.append('logo', file);
      const res = await fetch(`${apiPath}/api/upload-logo`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('token') || ''}`,
        },
        body: formData,
      });
      const json = await res.json();
      if (res.ok && (json.logoUrl || json.fileUrl)) {
        const nextUrl = json.logoUrl || json.fileUrl;
        setValue('logoUrl', nextUrl, { shouldDirty: true });
        notify('Company logo uploaded!');
      } else {
        notifyError(json.message || 'Logo upload failed.');
      }
    } catch (err) {
      notifyError('Logo upload failed.');
    } finally {
      setUploadingLogo(false);
    }
  };

  const confirmAndSave = async () => {
    if (!pendingData) return;
    setShowConfirmModal(false);
    setLoading(true);

    try {
      const payload = {
        ...pendingData,
        kvkNumber: pendingData.companyRegNumber || pendingData.kvkNumber || '',
        btwNumber: pendingData.companyVatNumber || pendingData.companyTaxNumber || pendingData.btwNumber || '',
      };
      const response = await axios.post(`${apiPath}/api/company-details`, payload, {
        withCredentials: true,
      });

      if (response.status >= 200 && response.status < 300) {
        notify('Company details updated successfully!');
      } else {
        notifyError(response.data?.message || response.data?.msg || 'Failed to update company details.');
      }
    } catch (error) {
      console.error('Error updating company details:', error);
      notifyError(error?.response?.data?.message || error?.response?.data?.msg || 'Failed to update company details.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      {loading && <Loader />}

      {/* Header Info */}
      <div className="border-b border-stroke dark:border-strokedark pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h3 className="text-xl font-bold text-black dark:text-white flex items-center gap-2">
            <MdOutlineBusiness className="text-primary text-2xl" />
            Company & Business Details
          </h3>
          <p className="text-sm text-body dark:text-bodydark mt-1">
            Official company credentials printed on quotations, bills, tax invoices and emails.
          </p>
        </div>
        <div className="flex items-center gap-1.5 text-xs text-primary bg-primary/10 px-3 py-1.5 rounded-lg border border-primary/20 self-start sm:self-auto font-medium">
          <MdInfoOutline className="text-sm" />
          Used across CRM invoices
        </div>
      </div>

      <form onSubmit={handleSubmit(handleFormSubmit)} className="space-y-6">
        {/* Section 1: Basic Identity */}
        <div className="bg-gray-2/70 dark:bg-meta-4/20 p-5 rounded-2xl border border-stroke dark:border-strokedark space-y-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <MdFactCheck className="text-primary text-base" />
            Company Profile & Identity
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Company Name */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdOutlineBusiness className="text-slate-400 text-sm" />
                Company Name <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyName', { required: true })}
                placeholder="e.g. Bedrijf B.V."
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              />
              {errors.companyName && (
                <span className="text-meta-1 text-xs mt-1 block">Company Name is required</span>
              )}
            </div>

            {/* Registration Number */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdConfirmationNumber className="text-slate-400 text-sm" />
                Company Registration No. <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyRegNumber', { required: true })}
                placeholder="e.g. 12345678"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              />
              {errors.companyRegNumber && (
                <span className="text-meta-1 text-xs mt-1 block">Register Number is required</span>
              )}
            </div>
          </div>
        </div>

        {/* Section 2: Address & Location */}
        <div className="bg-gray-2/70 dark:bg-meta-4/20 p-5 rounded-2xl border border-stroke dark:border-strokedark space-y-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <MdLocationOn className="text-primary text-base" />
            Headquarters & Location
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Address */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdLocationOn className="text-slate-400 text-sm" />
                Street Address <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyAddress', { required: true })}
                placeholder="e.g. Damrak 10"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              />
              {errors.companyAddress && (
                <span className="text-meta-1 text-xs mt-1 block">Address is required</span>
              )}
            </div>

            {/* Postcode */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdLocationOn className="text-slate-400 text-sm" />
                Postcode <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyPostalCode', { required: true })}
                placeholder="e.g. 1012 LG"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium uppercase"
              />
              {errors.companyPostalCode && (
                <span className="text-meta-1 text-xs mt-1 block">Postcode is required</span>
              )}
            </div>

            {/* State */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdMap className="text-slate-400 text-sm" />
                State / Province <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyState', { required: true })}
                placeholder="e.g. Amsterdam"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              />
              {errors.companyState && (
                <span className="text-meta-1 text-xs mt-1 block">State is required</span>
              )}
            </div>

            {/* Country */}
            <div className="md:col-span-2">
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdPublic className="text-slate-400 text-sm" />
                Country <span className="text-meta-1">*</span>
              </label>
              <select
                {...register('companyCountry', { required: true })}
                value={countryValue || ''}
                onChange={(e) => setValue('companyCountry', e.target.value, { shouldValidate: true, shouldDirty: true })}
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              >
                <option value="">Select Country</option>
                {countryList && countryList.length > 0 ? (
                  <>
                    {countryValue && !countryList.some((c) => c.name === countryValue) && (
                      <option value={countryValue}>{countryValue}</option>
                    )}
                    {countryList.map((c) => (
                      <option key={c._id || c.name} value={c.name}>
                        {c.name}{c.code ? ` (${c.code})` : ''}
                      </option>
                    ))}
                  </>
                ) : (
                  <>
                    <option value="Netherlands">Netherlands (NL)</option>
                    <option value="India">India (IN)</option>
                    <option value="United States">United States (US)</option>
                    <option value="United Kingdom">United Kingdom (UK)</option>
                    <option value="Canada">Canada (CA)</option>
                    <option value="Australia">Australia (AU)</option>
                    <option value="Germany">Germany (DE)</option>
                    <option value="United Arab Emirates">United Arab Emirates (UAE)</option>
                  </>
                )}
              </select>
              {errors.companyCountry && (
                <span className="text-meta-1 text-xs mt-1 block">Country is required</span>
              )}
            </div>
          </div>
        </div>

        {/* Section 3: Contact & Web */}
        <div className="bg-gray-2/70 dark:bg-meta-4/20 p-5 rounded-2xl border border-stroke dark:border-strokedark space-y-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <MdEmail className="text-primary text-base" />
            Contact & Digital Presence
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {/* Email */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdEmail className="text-slate-400 text-sm" />
                Company Email <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyEmail', { required: true, pattern: /^\S+@\S+$/i })}
                type="email"
                placeholder="contact@company.com"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              />
              {errors.companyEmail && (
                <span className="text-meta-1 text-xs mt-1 block">Valid email is required</span>
              )}
            </div>

            {/* Phone */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdPhone className="text-slate-400 text-sm" />
                Phone Number <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyPhone', { required: true })}
                placeholder="e.g. 020 1234567"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              />
              {errors.companyPhone && (
                <span className="text-meta-1 text-xs mt-1 block">Valid phone is required</span>
              )}
            </div>

            {/* Website */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdLanguage className="text-slate-400 text-sm" />
                Website URL <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyWebsite', { required: true })}
                placeholder="e.g. https://company.com"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              />
              {errors.companyWebsite && (
                <span className="text-meta-1 text-xs mt-1 block">Website is required</span>
              )}
            </div>
          </div>
        </div>

        {/* Section 4: Tax & VAT */}
        <div className="bg-gray-2/70 dark:bg-meta-4/20 p-5 rounded-2xl border border-stroke dark:border-strokedark space-y-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <MdReceiptLong className="text-primary text-base" />
            Taxation & Compliance Numbers
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Tax Number */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdReceiptLong className="text-slate-400 text-sm" />
                Tax ID / GSTIN / EIN <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyTaxNumber', { required: true })}
                placeholder="e.g. NL123456789B01"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium uppercase"
              />
              {errors.companyTaxNumber && (
                <span className="text-meta-1 text-xs mt-1 block">Tax Number is required</span>
              )}
            </div>

            {/* VAT Number */}
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5 flex items-center gap-1">
                <MdReceiptLong className="text-slate-400 text-sm" />
                VAT Number <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('companyVatNumber', { required: true })}
                placeholder="e.g. NL123456789B01"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium uppercase"
              />
              {errors.companyVatNumber && (
                <span className="text-meta-1 text-xs mt-1 block">VAT Number is required</span>
              )}
            </div>
          </div>
        </div>

        {/* Section 5: Bank & IBAN Details */}
        <div className="bg-gray-2/70 dark:bg-meta-4/20 p-5 rounded-2xl border border-stroke dark:border-strokedark space-y-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400 flex items-center gap-2">
            <MdReceiptLong className="text-primary text-base" />
            Bank &amp; Payment Details
          </h4>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5">
                Bank Name
              </label>
              <input
                {...register('bankName')}
                placeholder="e.g. ING Bank"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5">
                IBAN <span className="text-meta-1">*</span>
              </label>
              <input
                {...register('iban', { required: true })}
                placeholder="e.g. NL00 INGB 0000 0000 00"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium uppercase"
              />
              {errors.iban && (
                <span className="text-meta-1 text-xs mt-1 block">IBAN is required</span>
              )}
            </div>
            <div>
              <label className="block text-xs font-bold text-black dark:text-white mb-1.5">
                BIC / SWIFT
              </label>
              <input
                {...register('bic')}
                placeholder="e.g. INGBNL2A"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2.5 px-4 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 transition-all text-sm font-medium uppercase"
              />
            </div>
          </div>
        </div>

        {/* Section 6: Company Logo */}
        <div className="bg-gray-2/70 dark:bg-meta-4/20 p-5 rounded-2xl border border-stroke dark:border-strokedark space-y-4">
          <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Company Logo (PDF &amp; Emails)
          </h4>
          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
            {logoUrlValue && (
              <img
                src={logoUrlValue.startsWith('/') ? `${apiPath}${logoUrlValue}` : logoUrlValue}
                alt="Company Logo"
                className="h-14 w-auto rounded border border-stroke bg-white p-1 object-contain"
              />
            )}
            <div className="flex-1 w-full space-y-2">
              <input
                {...register('logoUrl')}
                placeholder="Logo URL or upload below"
                className="w-full bg-white dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-2 px-4 outline-none focus:border-primary text-sm"
              />
              <input
                type="file"
                accept="image/*"
                onChange={handleLogoUpload}
                disabled={uploadingLogo}
                className="block text-xs text-slate-600"
              />
            </div>
          </div>
        </div>

        {/* Submit Actions */}
        <div className="pt-2 flex items-center justify-end gap-3">
          <button
            type="submit"
            disabled={loading}
            className="flex items-center gap-2 bg-primary hover:bg-opacity-90 text-white font-semibold py-2.5 px-7 rounded-xl shadow-md shadow-primary/25 transition-all cursor-pointer disabled:opacity-50"
          >
            <MdSave className="text-lg" />
            {loading ? 'Saving Updates...' : 'Save Company Details'}
          </button>
        </div>
      </form>

      {/* Confirmation Modal */}
      {showConfirmModal && (
        <div className="fixed inset-0 z-9999 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-boxdark rounded-2xl p-6 sm:p-7 max-w-md w-full shadow-2xl border border-stroke dark:border-strokedark space-y-4 animate-in fade-in zoom-in duration-200">
            <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center text-2xl">
              <MdCheckCircleOutline />
            </div>
            <div>
              <h4 className="text-lg font-bold text-black dark:text-white">
                Confirm Details Update
              </h4>
              <p className="text-xs text-body dark:text-bodydark mt-1 leading-relaxed">
                Are you sure you want to update your official company details? These changes will immediately reflect across all generated quotations and invoices.
              </p>
            </div>
            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowConfirmModal(false)}
                className="px-4 py-2 rounded-xl text-xs sm:text-sm font-semibold border border-stroke dark:border-strokedark text-slate-700 dark:text-slate-200 hover:bg-gray-2 dark:hover:bg-strokedark transition-colors cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={confirmAndSave}
                className="px-5 py-2 rounded-xl text-xs sm:text-sm font-semibold bg-primary hover:bg-opacity-90 text-white shadow-md shadow-primary/25 transition-all cursor-pointer"
              >
                Confirm & Update
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanySettings;

