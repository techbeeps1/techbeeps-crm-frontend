import React, { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import PersonAddIcon from '@mui/icons-material/PersonAdd';
import CloseIcon from '@mui/icons-material/Close';
import { apiPath } from '../../../apiPath';
import axios from 'axios';
import { toast } from 'react-toastify';
import { isValidPhoneNumber, normalizePhoneNumber, validatePersonName } from '../../utils/phoneUtil';
import { validateDutchPostcode, formatDutchPostcode } from '../../utils/dutchAddressLookup';
import { runDutchAddressLookup } from '../../components/common/DutchPostcodeLookup';
import { handleFormValidationErrors } from '../../utils/formErrorHelper';
import DirtyConfirmDialog from '../../components/common/DirtyConfirmDialog';

const EMPTY_LEAD_VALUES = {
  typeOfCustomer: '',
  companyName: '',
  kvkNumber: '',
  vatNumber: '',
  firstName: '',
  lastName: '',
  email: '',
  contact: '',
  gender: '',
  howDidYouFindUs: '',
  postcode: '',
  city: '',
  language: '',
};

const NewUserLead = ({ handler, setOpen, open, type = "leads" }) => {
  const {
    register,
    handleSubmit,
    formState: { errors, isDirty },
    control,
    reset,
    watch,
    setValue,
    setError,
  } = useForm({ defaultValues: EMPTY_LEAD_VALUES });

  const [loading, setLoading] = useState(false);
  const [showDirtyConfirm, setShowDirtyConfirm] = useState(false);
  const [duplicateWarning, setDuplicateWarning] = useState(null);
  const [forceDuplicate, setForceDuplicate] = useState(false);

  const postcodeWatch = watch('postcode');
  const houseNumberWatch = watch('houseNumber');

  React.useEffect(() => {
    if (!postcodeWatch || !houseNumberWatch) return;
    const timer = setTimeout(() => {
      runDutchAddressLookup({ watch, setValue });
    }, 350);
    return () => clearTimeout(timer);
  }, [postcodeWatch, houseNumberWatch, watch, setValue]);

  React.useEffect(() => {
    if (open) {
      setShowDirtyConfirm(false);
    }
  }, [open]);

  const checkIsDirty = () => {
    if (isDirty) return true;
    const vals = watch();
    if (vals.firstName || vals.lastName || vals.email || vals.contact || vals.postcode || vals.city || vals.typeOfCustomer || vals.gender || vals.companyName || vals.kvkNumber || vals.vatNumber) {
      return true;
    }
    return false;
  };

  const handleRequestClose = () => {
    if (checkIsDirty()) {
      setShowDirtyConfirm(true);
    } else {
      handleForceClose();
    }
  };

  const handleForceClose = () => {
    setShowDirtyConfirm(false);
    setDuplicateWarning(null);
    setForceDuplicate(false);
    reset(EMPTY_LEAD_VALUES);
    setOpen(false);
  };

  const handleClose = handleRequestClose;

  const notify = (message) =>
    toast.success(message, {
      autoClose: 2000,
    });
  const notifyError = (message) =>
    toast.error(message, {
      autoClose: 2000,
    });

  const NewCustomer = async (e) => {
    e.contact = normalizePhoneNumber(e.contact);
    e.postcode = formatDutchPostcode(e.postcode);

    if (loading) return;
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post(
        `${apiPath}/leads/leads`,
        { ...e, type: type, allowDuplicate: forceDuplicate },
        {
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}` } : {}),
            ...(forceDuplicate ? { 'X-Allow-Duplicate': 'true' } : {}),
          },
        },
      );
      if (response.data.success === true) {
        handleForceClose();
        handler();
        setLoading(false);
        notify(type === 'leads' ? 'Lead added successfully' : 'Customer added successfully');
      }
    } catch (error) {
      console.log(error);
      setLoading(false);
      const resData = error.response?.data;
      if (error.response?.status === 409 && resData?.existingLead) {
        setDuplicateWarning(resData.existingLead);
        notifyError(resData.message || resData.error || 'A lead with matching details already exists');
      } else {
        notifyError(resData?.message || resData?.error || 'Something went wrong');
      }
    }
  };

  const onSubmit = (data) => {
    NewCustomer(data);
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-sm p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleClose();
      }}
    >
      <div
        className="bg-white dark:bg-boxdark rounded-2xl shadow-2xl border border-slate-100 dark:border-strokedark max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden animate-in fade-in zoom-in duration-200"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Modern Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 dark:border-strokedark bg-slate-50/60 dark:bg-slate-800/40">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center font-bold">
              <PersonAddIcon />
            </div>
            <div>
              <h3 className="text-lg font-bold text-slate-800 dark:text-white capitalize">
                New {type === 'leads' ? 'Lead' : 'Customer'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Fill in the details below to add a record to CRM.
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
        <div className="p-6 overflow-y-auto space-y-5">
          {/* Duplicate Lead Detection Alert Banner */}
            {duplicateWarning && (
              <div className="p-4 bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 rounded-2xl flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200 animate-in fade-in duration-150">
                <div className="w-8 h-8 rounded-xl bg-amber-100 dark:bg-amber-900/60 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 font-bold">
                  ⚠️
                </div>
                <div className="flex-1 space-y-1">
                  <div className="font-bold text-sm">
                    Existing Lead Found: #{duplicateWarning.leadIndex || ''} {duplicateWarning.name}
                  </div>
                  <p className="text-amber-700 dark:text-amber-300/90 text-xs">
                    An active lead is already registered with{' '}
                    {(() => {
                      const typedEmail = String(watch('email') || '').trim().toLowerCase();
                      const existingEmail = String(duplicateWarning.email || '').trim().toLowerCase();
                      const emailMatched = Boolean(typedEmail && existingEmail && typedEmail === existingEmail);
                      if (emailMatched && duplicateWarning.contact) {
                        return `email (${duplicateWarning.email})`;
                      }
                      if (!emailMatched && duplicateWarning.contact) {
                        return `contact (${duplicateWarning.contact})`;
                      }
                      return duplicateWarning.email
                        ? `email (${duplicateWarning.email})`
                        : `contact (${duplicateWarning.contact})`;
                    })()}. Status: <strong>{duplicateWarning.status}</strong>.
                  </p>
                  <div className="pt-2 flex items-center gap-2">
                    <label className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-200 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={forceDuplicate}
                        onChange={(e) => setForceDuplicate(e.target.checked)}
                        className="rounded border-slate-300 text-primary focus:ring-primary/20 w-4 h-4 cursor-pointer"
                      />
                      <span>Create as separate duplicate inquiry</span>
                    </label>
                  </div>
                </div>
              </div>
            )}
            <form
            onSubmit={handleSubmit(onSubmit, (errs) =>
              handleFormValidationErrors(errs, { fallbackMessage: 'Please fix the highlighted lead fields.' })
            )}
            noValidate
            id="customer-form"
            className="space-y-4"
          >
            {/* Customer Type Dropdown */}
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                Type of Customer <span className="text-rose-500">*</span>
              </label>
              <Controller
                name="typeOfCustomer"
                control={control}
                defaultValue=""
                rules={{ required: 'Type of customer is required' }}
                render={({ field }) => (
                  <select
                    {...field}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs cursor-pointer"
                  >
                    <option value="" disabled>Select your customer type</option>
                    <option value="Commercial">Commercial</option>
                    {field.value === 'Commerical' && (
                      <option value="Commerical" style={{ display: 'none' }}>Commercial</option>
                    )}
                    <option value="Individual">Individual</option>
                  </select>
                )}
              />
              {errors.typeOfCustomer && (
                <span className="text-xs text-rose-500 font-medium mt-1 block">
                  {errors.typeOfCustomer.message}
                </span>
              )}
            </div>

            {(watch('typeOfCustomer') === 'Commercial' || watch('typeOfCustomer') === 'Commerical') && (
              <div className="p-4 rounded-xl bg-slate-50/70 dark:bg-slate-800/40 border border-slate-200 dark:border-slate-700 space-y-3">
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                    Company Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. Acme Logistics B.V."
                    {...register('companyName', {
                      validate: (v) => {
                        const t = watch('typeOfCustomer');
                        if ((t === 'Commercial' || t === 'Commerical') && (!v || !String(v).trim())) {
                          return 'Company Name is required for Commercial leads';
                        }
                        return true;
                      },
                    })}
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                  />
                  {errors.companyName && (
                    <span className="text-xs text-rose-500 font-medium mt-1 block">
                      {errors.companyName.message}
                    </span>
                  )}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                      KvK Number
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. 12345678"
                      {...register('kvkNumber')}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                      VAT Number (BTW)
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. NL123456789B01"
                      {...register('vatNumber')}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* First Name & Last Name */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  First Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Jan"
                  {...register('firstName', { validate: (v) => validatePersonName(v, 'First name') })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                />
                {errors.firstName && (
                  <span className="text-xs text-rose-500 font-medium mt-1 block">
                    {errors.firstName.message}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Last Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. de Vries"
                  {...register('lastName', { validate: (v) => validatePersonName(v, 'Last name') })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                />
                {errors.lastName && (
                  <span className="text-xs text-rose-500 font-medium mt-1 block">
                    {errors.lastName.message}
                  </span>
                )}
              </div>
            </div>

            {/* Email & Contact Number */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Email <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  placeholder="e.g. naam@voorbeeld.nl"
                  {...register('email', {
                    required: 'Email is required',
                    pattern: {
                      value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                      message: 'Invalid email address',
                    },
                  })}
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
            </div>

            {/* Gender & Find Us */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Gender
                </label>
                <Controller
                  name="gender"
                  control={control}
                  defaultValue=""
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs cursor-pointer"
                    >
                      <option value="">Select Gender (Optional)</option>
                      <option value="male">Male</option>
                      <option value="female">Female</option>
                      <option value="other">Other</option>
                    </select>
                  )}
                />
                {errors.gender && (
                  <span className="text-xs text-rose-500 font-medium mt-1 block">
                    {errors.gender.message}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Find Us
                </label>
                <Controller
                  name="findUs"
                  control={control}
                  defaultValue=""
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs cursor-pointer"
                    >
                      <option value="" disabled>Select how you found us</option>
                      <option value="social_media">Social Media</option>
                      <option value="Google">Google</option>
                      <option value="Friend">Friend</option>
                      <option value="Website">Website</option>
                      <option value="Other">Other</option>
                    </select>
                  )}
                />
                {errors.findUs && (
                  <span className="text-xs text-rose-500 font-medium mt-1 block">
                    {errors.findUs.message}
                  </span>
                )}
              </div>
            </div>

            {/* Postal Code, House Number, City, Language */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Postal Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. 1012 AB"
                  {...register('postcode', {
                    validate: validateDutchPostcode,
                    onBlur: () => {
                      runDutchAddressLookup({ watch, setValue });
                    },
                  })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                />
                {(errors.postcode || errors[type]?.postcode) && (
                  <span className="text-xs text-rose-500 font-medium mt-1 block">
                    {errors.postcode?.message || errors[type]?.postcode?.message}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  House Number
                </label>
                <input
                  type="text"
                  placeholder="e.g. 12"
                  {...register('houseNumber', {
                    onBlur: () => {
                      runDutchAddressLookup({ watch, setValue });
                    },
                  })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                />
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  City <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  placeholder="e.g. Amsterdam"
                  {...register('city', {
                    validate: (v) => {
                      const t = String(v || '').trim();
                      if (!t) return 'City is required';
                      if (t.length < 2 || t.length > 55) return 'City must be between 2 and 55 characters';
                      return true;
                    },
                  })}
                  className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs placeholder:text-slate-400"
                />
                {(errors.city || errors[type]?.city) && (
                  <span className="text-xs text-rose-500 font-medium mt-1 block">
                    {errors.city?.message || errors[type]?.city?.message}
                  </span>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-1.5">
                  Language
                </label>
                <Controller
                  name="taal"
                  control={control}
                  defaultValue=""
                  render={({ field }) => (
                    <select
                      {...field}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/50 dark:bg-slate-800/50 text-slate-800 dark:text-slate-100 text-xs focus:bg-white dark:focus:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all shadow-xs cursor-pointer"
                    >
                      <option value="" disabled>Select Language</option>
                      <option value="Dutch">Dutch</option>
                      <option value="English">English</option>
                      <option value="German">German</option>
                      <option value="French">French</option>
                    </select>
                  )}
                />
                {errors.taal && (
                  <span className="text-xs text-rose-500 font-medium mt-1 block">
                    {errors.taal.message}
                  </span>
                )}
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
            form="customer-form"
            disabled={loading}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-primary text-white font-semibold text-xs hover:bg-primary/90 active:scale-95 disabled:opacity-50 transition-all shadow-md shadow-primary/25 cursor-pointer"
          >
            {loading ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin"></span>
                <span>Saving...</span>
              </>
            ) : (
              <span>Create Lead</span>
            )}
          </button>
        </div>
      </div>

      {/* EXEC-30: Dirty Form Confirmation Dialog for New Lead */}
      <DirtyConfirmDialog
        open={showDirtyConfirm}
        title="Unsaved Lead Changes"
        message="You have unsaved changes in this lead. If you close now, all your entered information will be discarded. What would you like to do?"
        discardText="Discard Lead Changes"
        continueText="Continue Editing"
        onContinueEditing={() => setShowDirtyConfirm(false)}
        onDiscardChanges={handleForceClose}
      />
    </div>
  );
};

export default NewUserLead;




