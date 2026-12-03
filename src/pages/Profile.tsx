import React, { useContext, useState, useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { Dialog } from '@mui/material';
import { UserContext } from '../UserContext';
import { useForm, Controller } from 'react-hook-form';
import DatePickerComponent from '../common/Datepicker';
import { apiPath } from '../../apiPath';
import axios from 'axios';
import Loader from '../common/Loader';
import { toast } from 'react-toastify';
import {
  MdEdit,
  MdSave,
  MdClose,
  MdPerson,
  MdEmail,
  MdPhone,
  MdHome,
  MdLocationOn,
  MdPublic,
  MdApartment,
  MdMarkunreadMailbox,
  MdCake,
  MdLanguage,
  MdBoy,
  MdVerified,
  MdContentCopy,
  MdCheckCircle,
  MdAccountCircle,
  MdLockOutline,
  MdLocationCity,
  MdSignpost,
} from 'react-icons/md';

const Profile: React.FC = () => {
  const [open, setOpen] = useState(false);
  const { userData, fetchProfile, setUserData, id } = useContext(UserContext) as any;
  const [loading, setLoading] = useState<boolean>(false);
  const [copiedField, setCopiedField] = useState<string | null>(null);
  const [countryList, setCountryList] = useState<any[]>([]);
  const [twoFactorSetupData, setTwoFactorSetupData] = useState<{ qrDataUrl: string; manualKey: string } | null>(null);
  const [twoFactorCode, setTwoFactorCode] = useState<string>('');
  const [twoFactorDisableOpen, setTwoFactorDisableOpen] = useState<boolean>(false);
  const [twoFactorDisableConfirmOpen, setTwoFactorDisableConfirmOpen] = useState<boolean>(false);
  const [twoFactorPassword, setTwoFactorPassword] = useState<string>('');
  const [twoFactorBusy, setTwoFactorBusy] = useState<boolean>(false);
  const [highlight2FA, setHighlight2FA] = useState<boolean>(false);
  const location = useLocation();

  useEffect(() => {
    if (location.hash === '#two-factor-auth') {
      setHighlight2FA(true);
      const scrollTimer = setTimeout(() => {
        document.getElementById('two-factor-auth')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }, 120);
      const clearTimer = setTimeout(() => setHighlight2FA(false), 2600);
      return () => {
        clearTimeout(scrollTimer);
        clearTimeout(clearTimer);
      };
    }
  }, [location.hash, location.key, userData]);

  const handleStartTwoFactorSetup = async () => {
    setTwoFactorBusy(true);
    try {
      const res = await axios.post(`${apiPath}/user/2fa/setup`, {}, { withCredentials: true });
      setTwoFactorSetupData(res.data);
      setTwoFactorCode('');
    } catch (err: any) {
      toast.error(err?.response?.data?.msg || 'Failed to start 2FA setup');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleVerifyTwoFactorSetup = async () => {
    if (!/^\d{6}$/.test(twoFactorCode.trim())) {
      toast.error('Please enter the 6-digit code from your Authenticator app');
      return;
    }
    setTwoFactorBusy(true);
    try {
      await axios.post(
        `${apiPath}/user/2fa/verify-setup`,
        { code: twoFactorCode.trim() },
        { withCredentials: true }
      );
      toast.success('Two-Factor Authentication enabled!');
      setTwoFactorSetupData(null);
      setTwoFactorCode('');
      await fetchProfile();
    } catch (err: any) {
      toast.error(err?.response?.data?.msg || 'Invalid 6-digit code');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  const handleDisableTwoFactor = async () => {
    if (!/^\d{6}$/.test(twoFactorCode.trim())) {
      toast.error('Enter the 6-digit Authenticator code');
      return;
    }
    setTwoFactorBusy(true);
    try {
      await axios.post(
        `${apiPath}/user/2fa/disable`,
        { code: twoFactorCode.trim() },
        { withCredentials: true }
      );
      toast.success('Two-Factor Authentication disabled');
      setTwoFactorDisableOpen(false);
      setTwoFactorCode('');
      await fetchProfile();
    } catch (err: any) {
      toast.error(err?.response?.data?.msg || 'Failed to disable 2FA');
    } finally {
      setTwoFactorBusy(false);
    }
  };

  // Fetch latest profile and country directory on mount
  useEffect(() => {
    fetchProfile();
    const fetchCountries = async () => {
      try {
        const res = await axios.get(`${apiPath}/api/sale_group?type=country`);
        if (Array.isArray(res.data)) {
          setCountryList(res.data);
        }
      } catch (err) {
        console.error('Failed to load country list in profile:', err);
      }
    };
    fetchCountries();
  }, []);

  const notify = (message: string) =>
    toast.success(message, {
      autoClose: 2000,
    });
  const notifyError = (message: string) =>
    toast.error(message, {
      autoClose: 2000,
    });

  const copyToClipboard = (text: string, fieldName: string) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    notify(`${fieldName} copied to clipboard!`);
    setTimeout(() => setCopiedField(null), 2000);
  };

  const {
    handleSubmit,
    control,
    reset,
    formState: { errors },
  } = useForm({
    defaultValues: {
      username: userData?.username || '',
      dob: userData?.dob || '',
      telephone: userData?.telephone || '',
      email: userData?.email || '',
      houseNumber: userData?.houseNumber || '',
      street: userData?.street || '',
      city: userData?.city || '',
      country: userData?.country || '',
      postCode: userData?.postCode || '',
      gender: userData?.gender || '',
      language: userData?.language || 'English (EN)',
    },
  });

  // Keep form in sync when userData updates from fetchProfile
  useEffect(() => {
    if (userData) {
      reset({
        username: userData?.username || '',
        dob: userData?.dob || '',
        telephone: userData?.telephone || '',
        email: userData?.email || '',
        houseNumber: userData?.houseNumber || '',
        street: userData?.street || '',
        city: userData?.city || '',
        country: userData?.country || '',
        postCode: userData?.postCode || '',
        gender: userData?.gender || '',
        language: userData?.language || 'English (EN)',
      });
    }
  }, [userData, reset]);

  const handleOpen = () => {
    reset({
      username: userData?.username || '',
      dob: userData?.dob || '',
      telephone: userData?.telephone || '',
      email: userData?.email || '',
      houseNumber: userData?.houseNumber || '',
      street: userData?.street || '',
      city: userData?.city || '',
      country: userData?.country || '',
      postCode: userData?.postCode || '',
      gender: userData?.gender || '',
      language: userData?.language || 'English (EN)',
    });
    setOpen(true);
  };

  const handleClose = () => setOpen(false);

  const onSubmit = (data: any) => {
    const targetUserId = userData?._id || userData?.id || userData?.userId || id;
    updateProfile({ id: targetUserId, ...data });
  };

  const updateProfile = async (data: any): Promise<any> => {
    setLoading(true);
    if (!data.username || data.username.trim() === '') {
      notifyError('Name is required');
      setLoading(false);
      return;
    }
    if (data.username.trim().length < 2 || data.username.trim().length > 55) {
      notifyError('Name must be between 2 and 55 characters');
      setLoading(false);
      return;
    }

    if (data.telephone && data.telephone.trim() !== '') {
      const cleanPhone = data.telephone.replace(/[\s\-()]/g, '');
      if (!/^\+?[0-9]{7,15}$/.test(cleanPhone)) {
        notifyError('Invalid phone number (should be 7 to 15 digits)');
        setLoading(false);
        return;
      }
    }

    if (!data.houseNumber || data.houseNumber.trim() === '') {
      notifyError('House number is required');
      setLoading(false);
      return;
    }
    if (data.houseNumber.trim().length < 2 || data.houseNumber.trim().length > 15) {
      notifyError('House number must be between 2 and 15 characters');
      setLoading(false);
      return;
    }

    if (!data.street || data.street.trim() === '') {
      notifyError('Street address is required');
      setLoading(false);
      return;
    }
    if (data.street.trim().length < 2 || data.street.trim().length > 55) {
      notifyError('Street address must be between 2 and 55 characters');
      setLoading(false);
      return;
    }

    if (!data.city || data.city.trim() === '') {
      notifyError('City is required');
      setLoading(false);
      return;
    }
    if (data.city.trim().length < 2 || data.city.trim().length > 56) {
      notifyError('City must be between 2 and 56 characters');
      setLoading(false);
      return;
    }

    if (!data.country || data.country.trim() === '') {
      notifyError('Country is required');
      setLoading(false);
      return;
    }
    if (data.country.trim().length < 2 || data.country.trim().length > 56) {
      notifyError('Country must be between 2 and 56 characters');
      setLoading(false);
      return;
    }

    if (!data.postCode || data.postCode.trim() === '') {
      notifyError('Postal code is required');
      setLoading(false);
      return;
    }
    if (data.postCode.trim().length < 3 || data.postCode.trim().length > 12) {
      notifyError('Postal code must be between 3 and 12 characters');
      setLoading(false);
      return;
    }

    try {
      const currentToken = localStorage.getItem('token');
      const response = await axios.post(`${apiPath}/user/update`, data, {
        headers: currentToken ? { Authorization: `Bearer ${currentToken}` } : {},
      });
      handleClose();

      const updatedUser = response.data?.user || response.data;
      if (updatedUser && typeof updatedUser === 'object') {
        const merged = { ...userData, ...updatedUser };
        setUserData(merged);
        localStorage.setItem('user', JSON.stringify(merged));
      }

      await fetchProfile();
      notify('Profile updated successfully');
    } catch (error: any) {
      notifyError(`Failed to update profile. ${error?.response?.data?.msg || error?.message}`);
    } finally {
      setLoading(false);
    }
  };

  const formatDob = (dobValue: any) => {
    if (!dobValue) return 'N/A';
    try {
      const d = new Date(dobValue);
      if (isNaN(d.getTime())) return String(dobValue);
      return new Intl.DateTimeFormat('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }).format(d);
    } catch {
      return String(dobValue);
    }
  };

  const getInitials = (name: string) => {
    if (!name) return 'TB';
    return name
      .split(' ')
      .map((n) => n[0])
      .join('')
      .toUpperCase()
      .slice(0, 2);
  };

  const fullAddress = [
    userData?.houseNumber,
    userData?.street,
    userData?.addition,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {loading && <Loader />}

      {/* 1. Hero Profile Header Card */}
      <div className="bg-white dark:bg-boxdark rounded-3xl border border-stroke dark:border-strokedark shadow-sm overflow-hidden relative">
        {/* Dynamic Gradient Cover Banner */}
        <div className="h-36 sm:h-44 bg-gradient-to-r from-primary via-indigo-600 to-purple-700 relative overflow-hidden">
          {/* Subtle geometric pattern overlay */}
          <div className="absolute inset-0 opacity-15 bg-[radial-gradient(#fff_1px,transparent_1px)] [background-size:16px_16px]"></div>
          <div className="absolute top-4 right-5 flex items-center gap-2 bg-white/15 backdrop-blur-md px-3.5 py-1.5 rounded-full text-white text-xs font-semibold border border-white/20 shadow-xs">
            <span className="w-2 h-2 rounded-full bg-meta-3 animate-pulse"></span>
            <span>Universal Movers Staff Portal</span>
          </div>
        </div>

        {/* Profile Main Body */}
        <div className="px-6 sm:px-8 pb-6 relative">
          {/* Top Avatar & Action Bar */}
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            {/* Avatar overlapping banner cleanly */}
            <div className="relative -mt-14 sm:-mt-16 shrink-0 self-center sm:self-auto">
              <div className="w-24 h-24 sm:w-30 sm:h-30 rounded-2xl p-1 bg-gradient-to-tr from-primary to-purple-600 shadow-xl">
                <div className="w-full h-full rounded-xl bg-white dark:bg-boxdark flex items-center justify-center overflow-hidden">
                  <span className="text-2xl sm:text-3xl font-extrabold bg-gradient-to-r from-primary to-indigo-600 bg-clip-text text-transparent">
                    {getInitials(userData?.username)}
                  </span>
                </div>
              </div>
              <div
                className="absolute -bottom-1 -right-1 flex items-center justify-center w-6.5 h-6.5 rounded-full bg-meta-3 border-2 border-white dark:border-boxdark shadow-md text-white"
                title="Active Account"
              >
                <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
              </div>
            </div>

            {/* Action CTA on Right */}
            <div className="flex items-center justify-center sm:justify-end shrink-0 pt-2 sm:pt-0">
              <button
                onClick={handleOpen}
                className="flex items-center gap-2 bg-gradient-to-r from-primary to-indigo-600 hover:from-primary/90 hover:to-indigo-700 text-white font-bold py-2.5 px-6 rounded-xl shadow-md shadow-primary/25 hover:shadow-primary/40 hover:scale-[1.02] active:scale-[0.98] transition-all text-xs sm:text-sm cursor-pointer"
              >
                <MdEdit className="text-base" />
                <span>Edit Profile</span>
              </button>
            </div>
          </div>

          {/* User Identity & Info Chips Row */}
          <div className="mt-3.5 space-y-2 text-center sm:text-left">
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5">
              <h1 className="text-2xl sm:text-3xl font-extrabold text-black dark:text-white tracking-tight">
                {userData?.username || 'Universal Movers Admin'}
              </h1>
              <span className="inline-flex items-center gap-1 px-3 py-0.5 rounded-full text-xs font-extrabold bg-primary/10 text-primary border border-primary/20">
                <MdVerified className="text-sm" />
                {userData?.role || 'Admin'}
              </span>
            </div>

            {/* Quick Info Badges */}
            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2.5 text-xs text-body dark:text-bodydark pt-0.5">
              <button
                type="button"
                onClick={() => copyToClipboard(userData?.email, 'Email')}
                className="flex items-center gap-1.5 bg-gray-2/60 dark:bg-meta-4/30 px-3 py-1 rounded-lg hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer border border-stroke/50 dark:border-strokedark"
                title="Click to copy email"
              >
                <MdEmail className="text-slate-400 text-sm" />
                <span className="font-medium">{userData?.email || 'N/A'}</span>
                {copiedField === 'Email' ? (
                  <MdCheckCircle className="text-meta-3 text-xs ml-1" />
                ) : (
                  <MdContentCopy className="text-slate-400 text-xs ml-1 opacity-60" />
                )}
              </button>

              {userData?.telephone && (
                <button
                  type="button"
                  onClick={() => copyToClipboard(userData?.telephone, 'Phone')}
                  className="flex items-center gap-1.5 bg-gray-2/60 dark:bg-meta-4/30 px-3 py-1 rounded-lg hover:bg-primary/10 hover:text-primary transition-colors cursor-pointer border border-stroke/50 dark:border-strokedark"
                  title="Click to copy phone"
                >
                  <MdPhone className="text-slate-400 text-sm" />
                  <span className="font-medium">{userData.telephone}</span>
                  {copiedField === 'Phone' ? (
                    <MdCheckCircle className="text-meta-3 text-xs ml-1" />
                  ) : (
                    <MdContentCopy className="text-slate-400 text-xs ml-1 opacity-60" />
                  )}
                </button>
              )}

              {userData?.city && (
                <span className="flex items-center gap-1.5 bg-gray-2/60 dark:bg-meta-4/30 px-3 py-1 rounded-lg border border-stroke/50 dark:border-strokedark">
                  <MdLocationOn className="text-slate-400 text-sm" />
                  <span className="font-medium">
                    {userData.city}
                    {userData.country ? `, ${userData.country}` : ''}
                  </span>
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Two-Column Specification Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Card 1: Personal Particulars */}
        <div className="bg-white dark:bg-boxdark rounded-3xl border border-stroke dark:border-strokedark p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-stroke dark:border-strokedark">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xl shrink-0">
                <MdPerson />
              </div>
              <div>
                <h3 className="text-base font-bold text-black dark:text-white">
                  Personal Particulars
                </h3>
                <p className="text-xs text-body dark:text-bodydark">
                  Individual identity details and communication channels
                </p>
              </div>
            </div>
            <button
              onClick={handleOpen}
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <MdEdit className="text-sm" />
              <span>Edit</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Full Name */}
            <div className="bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 space-y-1">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <MdPerson className="text-primary text-sm" />
                <span>Full Name</span>
              </div>
              <p className="text-sm font-bold text-black dark:text-white pl-5.5 truncate">
                {userData?.username || '—'}
              </p>
            </div>

            {/* Gender */}
            <div className="bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 space-y-1">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <MdBoy className="text-primary text-sm" />
                <span>Gender</span>
              </div>
              <p className="text-sm font-bold text-black dark:text-white pl-5.5 capitalize">
                {userData?.gender || 'Not specified'}
              </p>
            </div>

            {/* Date of Birth */}
            <div className="bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 space-y-1">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <MdCake className="text-primary text-sm" />
                <span>Date of Birth</span>
              </div>
              <p className="text-sm font-bold text-black dark:text-white pl-5.5">
                {formatDob(userData?.dob)}
              </p>
            </div>

            {/* Preferred Language */}
            <div className="bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 space-y-1">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <MdLanguage className="text-primary text-sm" />
                <span>Language</span>
              </div>
              <p className="text-sm font-bold text-black dark:text-white pl-5.5 capitalize">
                {userData?.language || 'English (EN)'}
              </p>
            </div>

            {/* Email Address */}
            <div className="sm:col-span-2 bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                  <MdEmail className="text-primary text-sm" />
                  <span>Email Address</span>
                </div>
                <p className="text-sm font-bold text-black dark:text-white pl-5.5 truncate">
                  {userData?.email || 'N/A'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyToClipboard(userData?.email, 'Email')}
                className="p-2 rounded-xl text-slate-400 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer shrink-0"
                title="Copy Email"
              >
                <MdContentCopy className="text-base" />
              </button>
            </div>

            {/* Phone Number */}
            <div className="sm:col-span-2 bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 flex items-center justify-between gap-3">
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                  <MdPhone className="text-primary text-sm" />
                  <span>Telephone Number</span>
                </div>
                <p className="text-sm font-bold text-black dark:text-white pl-5.5 font-mono">
                  {userData?.telephone || 'Not provided'}
                </p>
              </div>
              {userData?.telephone && (
                <button
                  type="button"
                  onClick={() => copyToClipboard(userData?.telephone, 'Phone')}
                  className="p-2 rounded-xl text-slate-400 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer shrink-0"
                  title="Copy Phone"
                >
                  <MdContentCopy className="text-base" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Card 2: Registered Address */}
        <div className="bg-white dark:bg-boxdark rounded-3xl border border-stroke dark:border-strokedark p-6 sm:p-7 shadow-xs space-y-5">
          <div className="flex items-center justify-between pb-4 border-b border-stroke dark:border-strokedark">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-indigo-500/10 text-indigo-500 flex items-center justify-center text-xl shrink-0">
                <MdHome />
              </div>
              <div>
                <h3 className="text-base font-bold text-black dark:text-white">
                  Registered Address
                </h3>
                <p className="text-xs text-body dark:text-bodydark">
                  Physical location and correspondence headquarters
                </p>
              </div>
            </div>
            <button
              onClick={handleOpen}
              className="text-xs font-bold text-primary hover:underline flex items-center gap-1 cursor-pointer"
            >
              <MdEdit className="text-sm" />
              <span>Edit</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {/* Street Address */}
            <div className="sm:col-span-2 bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 space-y-1">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <MdLocationOn className="text-indigo-500 text-sm" />
                <span>Street & House No.</span>
              </div>
              <p className="text-sm font-bold text-black dark:text-white pl-5.5 truncate">
                {fullAddress || 'Not specified'}
              </p>
            </div>

            {/* City */}
            <div className="bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 space-y-1">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <MdApartment className="text-indigo-500 text-sm" />
                <span>City / State</span>
              </div>
              <p className="text-sm font-bold text-black dark:text-white pl-5.5">
                {userData?.city || 'Not specified'}
              </p>
            </div>

            {/* Country */}
            <div className="bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 space-y-1">
              <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                <MdPublic className="text-indigo-500 text-sm" />
                <span>Country</span>
              </div>
              <p className="text-sm font-bold text-black dark:text-white pl-5.5">
                {userData?.country || 'Not specified'}
              </p>
            </div>

            {/* Postal Code */}
            <div className="sm:col-span-2 bg-gray-2/40 dark:bg-meta-4/20 p-3.5 rounded-2xl border border-stroke/60 dark:border-strokedark/60 flex items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-slate-400 text-xs font-bold uppercase tracking-wider">
                  <MdMarkunreadMailbox className="text-indigo-500 text-sm" />
                  <span>Postal / ZIP Code</span>
                </div>
                <p className="text-sm font-extrabold text-primary pl-5.5 font-mono">
                  {userData?.postCode || 'Not specified'}
                </p>
              </div>
              {userData?.postCode && (
                <button
                  type="button"
                  onClick={() => copyToClipboard(userData?.postCode, 'Postal Code')}
                  className="p-2 rounded-xl text-slate-400 hover:text-primary hover:bg-primary/10 transition-colors cursor-pointer shrink-0"
                  title="Copy Postal Code"
                >
                  <MdContentCopy className="text-base" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 2B. Two-Factor Authentication (Authenticator App) */}
      <div
        id="two-factor-auth"
        className={`bg-white dark:bg-boxdark rounded-3xl border p-6 sm:p-7 shadow-xs space-y-4 transition-all duration-300 ${
          highlight2FA
            ? 'border-primary ring-2 ring-primary/40 ring-offset-2'
            : 'border-stroke dark:border-strokedark'
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center text-xl shrink-0">
              <MdLockOutline />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-black dark:text-white">
                  Two-Factor Authentication (Authenticator App)
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                    userData?.twoFactorEnabled
                      ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-300'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {userData?.twoFactorEnabled ? 'Enabled' : 'Disabled'}
                </span>
              </div>
              <p className="text-xs text-body dark:text-bodydark mt-0.5">
                Use your Authenticator app for an extra layer of sign-in security.
              </p>
            </div>
          </div>

          {!userData?.twoFactorEnabled && !twoFactorSetupData && (
            <button
              type="button"
              disabled={twoFactorBusy}
              onClick={handleStartTwoFactorSetup}
              className="px-4 py-2 rounded-xl bg-primary text-white text-xs font-bold hover:bg-primary/90 transition-colors cursor-pointer disabled:opacity-50"
            >
              {twoFactorBusy ? 'Loading...' : 'Enable 2FA'}
            </button>
          )}

          {userData?.twoFactorEnabled && !twoFactorDisableOpen && (
            <button
              type="button"
              onClick={() => setTwoFactorDisableConfirmOpen(true)}
              className="px-4 py-2 rounded-xl border border-rose-300 text-rose-600 hover:bg-rose-50 dark:border-rose-800 dark:text-rose-400 text-xs font-bold transition-colors cursor-pointer"
            >
              Disable 2FA
            </button>
          )}
        </div>

        {twoFactorSetupData && (
          <div className="pt-4 border-t border-stroke dark:border-strokedark grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
            <div className="flex flex-col items-center p-4 rounded-2xl bg-slate-50 dark:bg-meta-4/20 border border-stroke dark:border-strokedark space-y-2">
              <img src={twoFactorSetupData.qrDataUrl} alt="2FA QR Code" className="w-44 h-44 rounded-lg bg-white p-2" />
              <p className="text-[11px] text-slate-500 text-center">
                Manual key: <code className="font-mono font-bold text-slate-700 dark:text-slate-200">{twoFactorSetupData.manualKey}</code>
              </p>
            </div>
            <div className="space-y-3">
              <p className="text-xs text-slate-600 dark:text-slate-300">
                1. Scan this QR code with your Authenticator app.<br />
                2. Enter the 6-digit code shown in the app to activate 2FA:
              </p>
              <input
                type="text"
                inputMode="numeric"
                maxLength={6}
                value={twoFactorCode}
                onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                placeholder="123456"
                className="w-full max-w-xs px-4 py-2.5 rounded-xl border border-stroke dark:border-strokedark bg-white dark:bg-form-input text-sm font-mono tracking-widest"
              />
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={twoFactorBusy}
                  onClick={handleVerifyTwoFactorSetup}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 cursor-pointer disabled:opacity-50"
                >
                  {twoFactorBusy ? 'Verifying...' : 'Confirm & Enable'}
                </button>
                <button
                  type="button"
                  onClick={() => setTwoFactorSetupData(null)}
                  className="px-4 py-2 rounded-xl border border-stroke dark:border-strokedark text-xs font-bold cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {twoFactorDisableOpen && (
          <div className="pt-4 border-t border-stroke dark:border-strokedark space-y-3 max-w-md">
            <p className="text-xs text-slate-600 dark:text-slate-300">
              Enter the 6-digit Authenticator code to disable 2FA:
            </p>
            <input
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={twoFactorCode}
              onChange={(e) => setTwoFactorCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              placeholder="6-digit code"
              className="w-full px-4 py-2 rounded-xl border border-stroke dark:border-strokedark bg-white dark:bg-form-input text-xs font-mono tracking-widest"
            />
            <div className="flex gap-2">
              <button
                type="button"
                disabled={twoFactorBusy}
                onClick={handleDisableTwoFactor}
                className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer disabled:opacity-50"
              >
                {twoFactorBusy ? 'Disabling...' : 'Confirm Disable'}
              </button>
              <button
                type="button"
                onClick={() => setTwoFactorDisableOpen(false)}
                className="px-4 py-2 rounded-xl border border-stroke dark:border-strokedark text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 2FA Disable Confirmation Dialog */}
      <Dialog
        open={twoFactorDisableConfirmOpen}
        onClose={() => setTwoFactorDisableConfirmOpen(false)}
        maxWidth="xs"
        fullWidth
        PaperProps={{
          className:
            'rounded-2xl bg-white dark:bg-boxdark border border-stroke dark:border-strokedark shadow-xl p-6',
        }}
      >
        <div className="space-y-4">
          <h3 className="text-base font-bold text-black dark:text-white">
            Disable Two-Factor Authentication?
          </h3>
          <p className="text-xs text-body dark:text-bodydark leading-relaxed">
            Disabling 2FA removes the extra Authenticator app verification step when signing in. Are you sure you want to continue?
          </p>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setTwoFactorDisableConfirmOpen(false)}
              className="px-4 py-2 rounded-xl border border-stroke dark:border-strokedark text-xs font-bold text-slate-700 dark:text-slate-200 cursor-pointer"
            >
              Keep 2FA Enabled
            </button>
            <button
              type="button"
              onClick={() => {
                setTwoFactorDisableConfirmOpen(false);
                setTwoFactorDisableOpen(true);
                setTwoFactorCode('');
                setTwoFactorPassword('');
              }}
              className="px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold hover:bg-rose-700 cursor-pointer"
            >
              Yes, Continue
            </button>
          </div>
        </div>
      </Dialog>

      {/* 3. Clean & Consistent Edit Profile Modal Dialog */}
      <Dialog
        open={open}
        onClose={handleClose}
        maxWidth="md"
        fullWidth
        PaperProps={{
          className:
            'rounded-2xl bg-white dark:bg-boxdark border border-stroke dark:border-strokedark shadow-xl overflow-hidden',
        }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-stroke dark:border-strokedark">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center text-lg">
              <MdEdit />
            </div>
            <div>
              <h3 className="font-bold text-base sm:text-lg text-black dark:text-white">
                Edit Profile
              </h3>
              <p className="text-xs text-body dark:text-bodydark">
                Update your personal and address details
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            className="text-slate-400 hover:text-black dark:hover:text-white p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-meta-4 transition-colors cursor-pointer"
          >
            <MdClose className="text-xl" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit(onSubmit)}>
          <div className="p-6 space-y-6 max-h-[calc(100vh-220px)] overflow-y-auto">
            {/* Section 1: Personal Information */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-1 border-b border-stroke/60 dark:border-strokedark/60">
                Personal Information
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* Full Name */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Full Name <span className="text-meta-1">*</span>
                  </label>
                  <Controller
                    name="username"
                    control={control}
                    rules={{
                      required: 'Name is required',
                      minLength: {
                        value: 2,
                        message: 'Name must be between 2 and 55 characters',
                      },
                      maxLength: {
                        value: 55,
                        message: 'Name must be between 2 and 55 characters',
                      },
                    }}
                    render={({ field }) => (
                      <input
                        {...field}
                        placeholder="Enter full name"
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.username ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      />
                    )}
                  />
                  {errors.username && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.username.message as string}
                    </p>
                  )}
                </div>

                {/* Date of Birth */}
                <div>
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Date of Birth <span className="text-meta-1">*</span>
                  </label>
                  <div className={`px-3 py-0.5 bg-slate-50/70 dark:bg-form-input border ${
                    errors.dob ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                  } rounded-xl`}>
                    <DatePickerComponent
                      name="dob"
                      control={control}
                      maxDate={new Date()}
                      label=""
                      rules={{ required: 'Date of birth is required' }}
                      errors={errors}
                      textFieldProps={{
                        variant: 'standard',
                        InputProps: {
                          disableUnderline: true,
                          style: { fontSize: '14px' },
                        },
                      }}
                    />
                  </div>
                  {errors.dob && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.dob.message as string}
                    </p>
                  )}
                </div>

                {/* Phone Number */}
                <div>
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Phone Number
                  </label>
                  <Controller
                    name="telephone"
                    control={control}
                    rules={{
                      validate: (val) => {
                        if (!val || val.trim() === '') return true;
                        const cleanPhone = val.replace(/[\s\-()]/g, '');
                        if (!/^\+?[0-9]{7,15}$/.test(cleanPhone)) {
                          return 'Please enter a valid phone number (7 to 15 digits)';
                        }
                        return true;
                      },
                    }}
                    render={({ field }) => (
                      <input
                        {...field}
                        placeholder="e.g. +31 6 12345678"
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.telephone ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      />
                    )}
                  />
                  {errors.telephone && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.telephone.message as string}
                    </p>
                  )}
                </div>

                {/* Gender */}
                <div>
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Gender
                  </label>
                  <Controller
                    name="gender"
                    control={control}
                    render={({ field }) => (
                      <select
                        {...field}
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.gender ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      >
                        <option value="" disabled hidden>
                          Select Gender
                        </option>
                        <option value="Male">Male</option>
                        <option value="Female">Female</option>
                        <option value="Other">Other</option>
                      </select>
                    )}
                  />
                  {errors.gender && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.gender.message as string}
                    </p>
                  )}
                </div>

                {/* Preferred Language */}
                <div>
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Preferred Language
                  </label>
                  <Controller
                    name="language"
                    control={control}
                    render={({ field }) => (
                      <select
                        {...field}
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.language ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      >
                        <option value="English (EN)">English (EN)</option>
                        <option value="Dutch (NL)">Dutch (NL)</option>
                        <option value="German (DE)">German (DE)</option>
                        <option value="French (FR)">French (FR)</option>
                        <option value="Spanish (ES)">Spanish (ES)</option>
                      </select>
                    )}
                  />
                  {errors.language && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.language.message as string}
                    </p>
                  )}
                </div>

                {/* Email Address (Read-only) */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Email Address
                  </label>
                  <Controller
                    name="email"
                    control={control}
                    disabled
                    render={({ field }) => (
                      <input
                        {...field}
                        disabled
                        className="w-full px-3.5 py-2.5 bg-gray-2 dark:bg-boxdark text-slate-500 border border-slate-200 dark:border-strokedark rounded-xl text-sm cursor-not-allowed"
                      />
                    )}
                  />
                </div>
              </div>
            </div>

            {/* Section 2: Address Information */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 pb-1 border-b border-stroke/60 dark:border-strokedark/60">
                Address Details
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {/* House Number */}
                <div>
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    House Number <span className="text-meta-1">*</span>
                  </label>
                  <Controller
                    name="houseNumber"
                    control={control}
                    rules={{
                      required: 'House number is required',
                      minLength: {
                        value: 2,
                        message: 'House number must be between 2 and 15 characters',
                      },
                      maxLength: {
                        value: 15,
                        message: 'House number must be between 2 and 15 characters',
                      },
                    }}
                    render={({ field }) => (
                      <input
                        {...field}
                        placeholder="e.g. 42A"
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.houseNumber ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      />
                    )}
                  />
                  {errors.houseNumber && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.houseNumber.message as string}
                    </p>
                  )}
                </div>

                {/* Street */}
                <div>
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Street Name <span className="text-meta-1">*</span>
                  </label>
                  <Controller
                    name="street"
                    control={control}
                    rules={{
                      required: 'Street address is required',
                      minLength: {
                        value: 2,
                        message: 'Street address must be between 2 and 55 characters',
                      },
                      maxLength: {
                        value: 55,
                        message: 'Street address must be between 2 and 55 characters',
                      },
                    }}
                    render={({ field }) => (
                      <input
                        {...field}
                        placeholder="e.g. Main Street"
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.street ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      />
                    )}
                  />
                  {errors.street && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.street.message as string}
                    </p>
                  )}
                </div>

                {/* City */}
                <div>
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    City <span className="text-meta-1">*</span>
                  </label>
                  <Controller
                    name="city"
                    control={control}
                    rules={{
                      required: 'City is required',
                      minLength: {
                        value: 2,
                        message: 'City must be between 2 and 56 characters',
                      },
                      maxLength: {
                        value: 56,
                        message: 'City must be between 2 and 56 characters',
                      },
                    }}
                    render={({ field }) => (
                      <input
                        {...field}
                        placeholder="e.g. Amsterdam"
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.city ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      />
                    )}
                  />
                  {errors.city && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.city.message as string}
                    </p>
                  )}
                </div>

                {/* Country */}
                <div>
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Country <span className="text-meta-1">*</span>
                  </label>
                  <Controller
                    name="country"
                    control={control}
                    rules={{
                      required: 'Country is required',
                      minLength: {
                        value: 2,
                        message: 'Country must be between 2 and 56 characters',
                      },
                      maxLength: {
                        value: 56,
                        message: 'Country must be between 2 and 56 characters',
                      },
                    }}
                    render={({ field }) => (
                      <select
                        {...field}
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.country ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      >
                        <option value="">Select Country</option>
                        {countryList && countryList.length > 0 ? (
                          countryList.map((c) => (
                            <option key={c._id || c.name} value={c.name}>
                              {c.name}{c.code ? ` (${c.code})` : ''}
                            </option>
                          ))
                        ) : (
                          <>
                            <option value="India">India (IN)</option>
                            <option value="Netherlands">Netherlands (NL)</option>
                            <option value="United States">United States (US)</option>
                            <option value="United Kingdom">United Kingdom (UK)</option>
                            <option value="Germany">Germany (DE)</option>
                            <option value="France">France (FR)</option>
                          </>
                        )}
                      </select>
                    )}
                  />
                  {errors.country && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.country.message as string}
                    </p>
                  )}
                </div>

                {/* Postal Code */}
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-black dark:text-white uppercase tracking-wider mb-1.5">
                    Postal / ZIP Code <span className="text-meta-1">*</span>
                  </label>
                  <Controller
                    name="postCode"
                    control={control}
                    rules={{
                      required: 'Postal code is required',
                      minLength: {
                        value: 3,
                        message: 'Postal code must be between 3 and 12 characters',
                      },
                      maxLength: {
                        value: 12,
                        message: 'Postal code must be between 3 and 12 characters',
                      },
                    }}
                    render={({ field }) => (
                      <input
                        {...field}
                        placeholder="e.g. 1015 CJ"
                        className={`w-full px-3.5 py-2.5 bg-slate-50/70 dark:bg-form-input border ${
                          errors.postCode ? 'border-meta-1' : 'border-slate-200 dark:border-strokedark'
                        } rounded-xl text-sm text-slate-800 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all`}
                      />
                    )}
                  />
                  {errors.postCode && (
                    <p className="text-meta-1 text-xs mt-1">
                      {errors.postCode.message as string}
                    </p>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-stroke dark:border-strokedark bg-gray-2/30 dark:bg-meta-4/10">
            <button
              type="button"
              onClick={handleClose}
              className="px-5 py-2.5 rounded-xl text-sm font-semibold border border-stroke dark:border-strokedark text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-strokedark transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-6 py-2.5 rounded-xl text-sm font-semibold bg-primary text-white hover:bg-primary/90 shadow-sm transition-all cursor-pointer"
            >
              Save Changes
            </button>
          </div>
        </form>
      </Dialog>
    </div>
  );
};

export default Profile;
