import React, { useEffect, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import SwapHorizIcon from '@mui/icons-material/SwapHoriz';
import CloseIcon from '@mui/icons-material/Close';
import { apiPath } from '../../../apiPath';
import axios from 'axios';
import { toast } from 'react-toastify';
import { isValidPhoneNumber } from '../../utils/phoneUtil';
import { DirtyConfirmDialog } from '../../components/common/DirtyConfirmDialog';
import { lookupDutchAddress } from '../../utils/dutchAddressLookup';

const ConvertAsCustomer = ({ handler, setOpen, open, type = 'Lead', customerData }) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    control,
    reset,
    watch,
    setValue,
  } = useForm({ defaultValues: customerData || {} });

  const [countries, setCountries] = useState([]);
  const [property, setProperty] = useState([]);
  const [loading, setLoading] = useState(false);
  const [showDirtyConfirm, setShowDirtyConfirm] = useState(false);
  const [lookupStatus, setLookupStatus] = useState(null);

  const handleAddressLookup = async () => {
    const rawPostcode = watch('postcode') || '';
    const houseNumber = watch('houseNumber') || '';
    const addition = watch('addition') || '';
    const country = watch('country') || 'Netherlands';
    if (!rawPostcode || !houseNumber) return;

    setLookupStatus(null);
    try {
      const res = await lookupDutchAddress({ postcode: rawPostcode, houseNumber, addition, country });
      if (res.success && res.street && res.city) {
        setValue('street', res.street, { shouldValidate: true, shouldDirty: true });
        setValue('city', res.city, { shouldValidate: true, shouldDirty: true });
        if (!watch('country')) {
          setValue('country', 'Netherlands', { shouldValidate: true, shouldDirty: true });
        }
        setLookupStatus({ type: 'success', text: `Auto-filled: ${res.street}, ${res.city}` });
      } else if (res.message && !res.message.includes('Foreign country')) {
        setLookupStatus({ type: 'info', text: res.message });
      }
    } catch {
      setLookupStatus({ type: 'info', text: 'Lookup unavailable; manual entry enabled.' });
    }
  };

  useEffect(() => {
    if (customerData) {
      reset(customerData);
    }
  }, [customerData, reset]);

  const handleClose = (force = false) => {
    if (force !== true && isDirty) {
      setShowDirtyConfirm(true);
      return;
    }
    setShowDirtyConfirm(false);
    setOpen(false);
  };

  useEffect(() => {
    if (!open || showDirtyConfirm) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') handleClose(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, showDirtyConfirm, isDirty]);

  const notify = (message) =>
    toast.success(message, {
      autoClose: 2000,
    });
  const notifyError = (message) =>
    toast.error(message, {
      autoClose: 2000,
    });

  useEffect(() => {
    axios
      .get(`${apiPath}/api/sale_group?type=country`)
      .then((response) => {
        const countryNames = response.data.map((country) => country.name);
        setCountries(countryNames);
      })
      .catch((error) => {
        console.error('Error fetching countries:', error);
      });

    axios
      .get(`${apiPath}/api/sale_group?type=property`)
      .then((response) => {
        const countryNames = response.data.map((country) => country.name);
        setProperty(countryNames);
      })
      .catch((error) => {
        console.error('Error fetching property types:', error);
      });
  }, []);

  const NewCustomer = async (e) => {
    if (!e?.email || e?.email?.trim() === '') {
      notifyError('Email is required');
      return;
    }

    if (!/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(e?.email?.trim())) {
      notifyError('Invalid email address');
      return;
    }

    if (!e?.contact || e?.contact?.trim() === '') {
      notifyError('Contact number is required');
      return;
    } else if (e?.contact && (e?.contact?.trim().length < 10 || e?.contact?.trim().length > 13)) {
      notifyError('Contact number must be between 10 and 13 digits');
      return;
    }

    if (e?.mobile && (e?.mobile?.trim().length < 10 || e?.mobile?.trim().length > 13)) {
      notifyError('Mobile number must be between 10 and 13 digits');
      return;
    }

    if (!e?.postcode || e?.postcode?.trim() === '') {
      notifyError('Postcode is required');
      return;
    } else if (e?.postcode?.trim().length < 3 || e?.postcode?.trim().length > 12) {
      notifyError('Postcode must be between 3 and 12 characters');
      return;
    }

    if (!e?.houseNumber || e?.houseNumber?.toString().trim() === '') {
      notifyError('House number is required');
      return;
    }

    if (!e?.street || e?.street?.trim() === '') {
      notifyError('Street is required');
      return;
    } else if (e?.street?.trim().length < 2 || e?.street?.trim().length > 55) {
      notifyError('Street must be between 2 and 55 characters');
      return;
    }

    if (!e?.city || e?.city?.trim() === '') {
      notifyError('City is required');
      return;
    } else if (e?.city?.trim().length < 2 || e?.city?.trim().length > 55) {
      notifyError('City must be between 2 and 55 characters');
      return;
    }

    if (!e?.typeOfProperty || e?.typeOfProperty?.trim() === '') {
      notifyError('Type of property is required');
      return;
    }

    if (!e?.country || e?.country?.trim() === '') {
      notifyError('Country is required');
      return;
    }

    if (loading) return;
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${apiPath}/leads/convert-as-customer`,
        { ...e, type: type },
        {
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
          },
        },
      );
      if (response.data.success === true) {
        handleClose(true);
        handler();
        reset();
        setLoading(false);
        notify('Lead Converted As Customer');
      }
    } catch (error) {
      console.log(error);
      setLoading(false);
      notifyError(error.response?.data?.error || 'Something went wrong');
    }
  };

  const onSubmit = (data) => {
    NewCustomer(data);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={handleClose}
    >
      <div
        className="bg-white dark:bg-boxdark rounded-2xl shadow-2xl border border-slate-100 dark:border-strokedark max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200 font-sans"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Modern Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-strokedark bg-slate-50/60 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 flex items-center justify-center font-bold">
              <SwapHorizIcon />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white">
                Convert Lead to Customer
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Complete address & property details to finalize conversion.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            <CloseIcon style={{ fontSize: 20 }} />
          </button>
        </div>

        {/* Modal Body Form */}
        <div className="p-6 overflow-y-auto space-y-6">
          {customerData?.existingCustomer && (
            <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-150">
              <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 font-bold">
                ⚠️
              </div>
              <div>
                <div className="font-bold text-sm">
                  Customer #{customerData.existingCustomer.customerIndex || ''} Already Exists
                </div>
                <p className="text-amber-700 dark:text-amber-300/90 text-xs mt-0.5">
                  A customer account for <strong>{customerData.existingCustomer.name}</strong> ({customerData.existingCustomer.email}) is already active in CRM. Converting this lead is disabled to prevent duplicate customer records.
                </p>
              </div>
            </div>
          )}
          <form onSubmit={handleSubmit(onSubmit)} noValidate id="convert-customer-form" className="space-y-6">
            <input type="hidden" {...register("type")} value="Customer" />

            {/* Contact Information Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-strokedark pb-2">
                Contact Information
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Email <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="email"
                    placeholder="e.g. guri7756@gmail.com"
                    {...register('email', { required: 'Email is required' })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                  {errors.email && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.email.message}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Contact Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 06 12345678 or +31 6 12345678"
                    {...register('contact', {
                      required: 'Contact number is required',
                      validate: (value) => {
                        if (!value || (typeof value === 'string' && value.trim().length === 0)) {
                          return 'Contact number is required';
                        }
                        return (
                          isValidPhoneNumber(value) ||
                          'Please enter a valid phone number (e.g. 06 12345678 or +31 6 12345678).'
                        );
                      },
                    })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                  {errors.contact && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.contact.message}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Mobile Number
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 9876543210"
                    {...register('mobile', {
                      maxLength: {
                        value: 13,
                        message: 'Mobile number must be at most 13 digits',
                      },
                    })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                  {errors.mobile && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.mobile.message}
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Address Information Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-strokedark pb-2">
                Address Details
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Postcode <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 1234 AB"
                    {...register('postcode', { required: 'Postcode is required', onBlur: handleAddressLookup })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                  {errors.postcode && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.postcode.message}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    House Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 42A"
                    {...register('houseNumber', { required: 'House number is required', onBlur: handleAddressLookup })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                  {errors.houseNumber && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.houseNumber.message}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Street <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Main Market Street"
                    {...register('street', { required: 'Street is required' })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                  {errors.street && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.street.message}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    City <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Anupgarh"
                    {...register('city', { required: 'City is required' })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                  {errors.city && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.city.message}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Addition / Landmark
                </label>
                <input
                  type="text"
                  placeholder="e.g. Apt 4B, Near Central Park"
                  {...register('addition', { onBlur: handleAddressLookup })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                />
                {lookupStatus && (
                  <span className={`text-xs mt-1 block ${lookupStatus.type === 'success' ? 'text-emerald-600' : 'text-slate-500'}`}>
                    {lookupStatus.text}
                  </span>
                )}
              </div>
            </div>

            {/* Property Details Section */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 dark:text-slate-500 border-b border-slate-100 dark:border-strokedark pb-2">
                Property & Location Details
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Type of Property <span className="text-rose-500">*</span>
                  </label>
                  <Controller
                    name="typeOfProperty"
                    control={control}
                    defaultValue=""
                    rules={{ required: 'Property type is required' }}
                    render={({ field }) => (
                      <select
                        {...field}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs cursor-pointer"
                      >
                        <option value="" disabled>Select property type</option>
                        {property.map((propItem, idx) => (
                          <option key={idx} value={propItem}>
                            {propItem}
                          </option>
                        ))}
                      </select>
                    )}
                  />
                  {errors.typeOfProperty && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.typeOfProperty.message}
                    </span>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Country <span className="text-rose-500">*</span>
                  </label>
                  <Controller
                    name="country"
                    control={control}
                    defaultValue=""
                    rules={{ required: 'Country is required' }}
                    render={({ field }) => (
                      <select
                        {...field}
                        className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs cursor-pointer"
                      >
                        <option value="" disabled>Select country</option>
                        {countries.map((cName, idx) => (
                          <option key={idx} value={cName}>
                            {cName}
                          </option>
                        ))}
                      </select>
                    )}
                  />
                  {errors.country && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.country.message}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Floor
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 2nd Floor"
                    {...register('floor')}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Distance to Lift
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 10m"
                    {...register('distanceToLift')}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Distance to Apartment
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 15m"
                    {...register('distanceToApartment')}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                </div>
              </div>
            </div>
          </form>
        </div>

        {/* Action Footer */}
        <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-slate-100 dark:border-strokedark bg-slate-50/60 dark:bg-slate-800/40">
          <button
            type="button"
            onClick={handleClose}
            className="px-5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 font-semibold text-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="convert-customer-form"
            disabled={loading || Boolean(customerData?.existingCustomer)}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs active:scale-95 disabled:opacity-50 transition-all shadow-md shadow-emerald-600/25 cursor-pointer"
          >
            {loading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Converting...</span>
              </>
            ) : (
              <span>Convert to Customer</span>
            )}
          </button>
        </div>
      </div>
      <DirtyConfirmDialog
        open={showDirtyConfirm}
        title="Discard changes?"
        message="You have unsaved changes in this lead conversion form. If you close now, your entered information will be discarded."
        discardText="Discard Changes"
        onContinueEditing={() => setShowDirtyConfirm(false)}
        onDiscardChanges={() => {
          reset(customerData || {});
          handleClose(true);
        }}
      />
    </div>
  );
};

export default ConvertAsCustomer;

