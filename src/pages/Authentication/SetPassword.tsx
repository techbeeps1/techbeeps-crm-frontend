import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useForm, SubmitHandler } from 'react-hook-form';
import axios from 'axios';
import { toast } from 'react-toastify';
import {
  MdCheckCircle,
  MdErrorOutline,
  MdLock,
  MdVisibility,
  MdVisibilityOff,
  MdArrowBack,
} from 'react-icons/md';
import { apiPath } from '../../../apiPath';
import { validatePassword } from '../../utils/passwordPolicy';
import { fetchCompanyLogo, resolveLogoUrl } from '../../utils/logoUtil';

interface SetPasswordInputs {
  newPassword: string;
  confirmPassword: string;
}

interface InviteInfo {
  username?: string;
  email?: string;
  role?: string;
}

const SetPassword: React.FC = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const token = (searchParams.get('token') || '').trim();

  const [status, setStatus] = useState<'loading' | 'ready' | 'invalid' | 'completed'>('loading');
  const [statusMessage, setStatusMessage] = useState<string>('');
  const [inviteInfo, setInviteInfo] = useState<InviteInfo | null>(null);
  const [submitting, setSubmitting] = useState<boolean>(false);
  const [showNewPw, setShowNewPw] = useState<boolean>(false);
  const [showConfirmPw, setShowConfirmPw] = useState<boolean>(false);
  const [logoUrl, setLogoUrl] = useState<string>(() => {
    const cached = typeof window !== 'undefined' ? localStorage.getItem('logoUrl') : null;
    return cached && cached.startsWith('http') ? resolveLogoUrl(cached) : resolveLogoUrl();
  });
  const [companyName, setCompanyName] = useState<string>('Universal Movers');

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<SetPasswordInputs>();

  const newPasswordValue = watch('newPassword');

  useEffect(() => {
    const loadBrand = async () => {
      const logo = await fetchCompanyLogo();
      if (logo) setLogoUrl(logo);
      try {
        const res = await fetch(`${apiPath}/api/company-details`);
        if (res.ok) {
          const data = await res.json();
          if (data?.companyName) setCompanyName(data.companyName);
          if (data?.logoUrl) setLogoUrl(resolveLogoUrl(data.logoUrl));
        }
      } catch {
        // Ignore branding load errors on public invite screen
      }
    };
    loadBrand();
  }, []);

  useEffect(() => {
    let active = true;
    const checkInvite = async () => {
      if (!token) {
        if (!active) return;
        setStatus('invalid');
        setStatusMessage('Missing invitation token. Please open the full link from your email.');
        return;
      }

      setStatus('loading');
      try {
        const res = await axios.get(`${apiPath}/user/invite-status`, {
          params: { token },
        });
        if (!active) return;
        if (res.data?.valid) {
          setInviteInfo({
            username: res.data.username,
            email: res.data.email,
            role: res.data.role,
          });
          setStatus('ready');
        } else {
          setStatus('invalid');
          setStatusMessage(res.data?.msg || 'This invitation link is invalid or has expired.');
        }
      } catch (err: any) {
        if (!active) return;
        setStatus('invalid');
        setStatusMessage(
          err?.response?.data?.msg || 'This invitation link is invalid or has expired.'
        );
      }
    };

    checkInvite();
    return () => {
      active = false;
    };
  }, [token]);

  const onSubmit: SubmitHandler<SetPasswordInputs> = async (data) => {
    const pwErr = validatePassword(data.newPassword || '');
    if (pwErr) {
      toast.error(pwErr);
      return;
    }
    if (data.newPassword !== data.confirmPassword) {
      toast.error('Passwords do not match');
      return;
    }

    setSubmitting(true);
    try {
      const res = await axios.post(
        `${apiPath}/user/set-password`,
        { token, newPassword: data.newPassword },
        { headers: { 'Content-Type': 'application/json' } }
      );
      toast.success(res.data?.msg || 'Password set successfully! You can now sign in.');
      setStatus('completed');
      setTimeout(() => {
        navigate('/login', { replace: true });
      }, 2000);
    } catch (err: any) {
      const msg = err?.response?.data?.msg || 'Failed to set password. Please try again.';
      toast.error(msg);
      if (err?.response?.status === 400 && /invalid|expired/i.test(msg)) {
        setStatusMessage(msg);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-boxdark-2 px-4 py-10">
      <div className="w-full max-w-md bg-white dark:bg-boxdark rounded-2xl shadow-xl border border-stroke dark:border-strokedark p-6 sm:p-8 space-y-6">
        <div className="text-center space-y-2">
          <div className="flex items-center justify-center gap-3 mb-2">
            {logoUrl ? (
              <img
                src={logoUrl}
                alt={companyName}
                className="max-h-14 max-w-[220px] object-contain"
                onError={() => {
                  if (logoUrl !== resolveLogoUrl()) {
                    setLogoUrl(resolveLogoUrl());
                  } else {
                    setLogoUrl('');
                  }
                }}
              />
            ) : (
              <div className="flex items-center gap-2.5">
                <div className="w-11 h-11 rounded-2xl bg-primary text-white flex items-center justify-center text-xl font-black shadow-md shadow-primary/30">
                  {companyName.charAt(0)}
                </div>
                <span className="font-extrabold text-2xl tracking-tight text-black dark:text-white">
                  {companyName}
                </span>
              </div>
            )}
          </div>

          <h1 className="text-2xl font-extrabold text-black dark:text-white tracking-tight">
            Set your password
          </h1>
          <p className="text-xs sm:text-sm text-body dark:text-bodydark font-medium">
            Activate your {companyName} employee account
          </p>
        </div>

        {status === 'loading' && (
          <div className="py-8 text-center space-y-3">
            <div className="w-9 h-9 mx-auto rounded-full border-3 border-primary border-t-transparent animate-spin" />
            <p className="text-sm text-slate-600 dark:text-slate-300">
              Verifying invitation link...
            </p>
          </div>
        )}

        {status === 'invalid' && (
          <div className="space-y-5 text-center py-2">
            <div className="w-12 h-12 rounded-2xl bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 flex items-center justify-center mx-auto">
              <MdErrorOutline className="text-2xl" />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Invitation Link Unavailable
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                {statusMessage}
              </p>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Ask your HR manager or administrator to click <strong>Resend Invite</strong> from the employee directory.
            </p>
            <Link
              to="/login"
              className="inline-flex items-center justify-center gap-1.5 w-full py-3 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-all"
            >
              <MdArrowBack className="text-base" />
              Back to Sign In
            </Link>
          </div>
        )}

        {status === 'completed' && (
          <div className="space-y-5 text-center py-2">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
              <MdCheckCircle className="text-2xl" />
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-bold text-slate-900 dark:text-white">
                Account Activated
              </p>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Your password has been saved. Redirecting you to Sign In...
              </p>
            </div>
            <Link
              to="/login"
              className="inline-flex items-center justify-center w-full py-3 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 transition-all"
            >
              Go to Sign In
            </Link>
          </div>
        )}

        {status === 'ready' && (
          <>
            {inviteInfo && (
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-meta-4/40 border border-stroke dark:border-strokedark text-xs space-y-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-slate-900 dark:text-white truncate">
                    {inviteInfo.username}
                  </span>
                  {inviteInfo.role && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold uppercase tracking-wider bg-primary/10 text-primary">
                      {inviteInfo.role}
                    </span>
                  )}
                </div>
                <p className="text-slate-500 dark:text-slate-300 truncate">
                  {inviteInfo.email}
                </p>
              </div>
            )}

            <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                  <MdLock className="text-primary text-sm" />
                  <span>New Password</span>
                </label>
                <div className="relative">
                  <input
                    {...register('newPassword', {
                      required: 'New password is required',
                      validate: (value) => validatePassword(value) || true,
                    })}
                    type={showNewPw ? 'text' : 'password'}
                    placeholder="Minimum 12 characters"
                    className="w-full bg-gray-2/50 dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-3 pl-4 pr-11 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 text-sm font-medium transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPw((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer transition-colors"
                  >
                    {showNewPw ? <MdVisibilityOff className="text-lg" /> : <MdVisibility className="text-lg" />}
                  </button>
                </div>
                {errors.newPassword && (
                  <p className="text-meta-1 text-xs mt-1.5 font-medium">
                    {errors.newPassword.message}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 mb-1.5 flex items-center gap-1.5">
                  <MdLock className="text-primary text-sm" />
                  <span>Confirm Password</span>
                </label>
                <div className="relative">
                  <input
                    {...register('confirmPassword', {
                      required: 'Please confirm your password',
                      validate: (value) =>
                        value === newPasswordValue || 'Passwords do not match',
                    })}
                    type={showConfirmPw ? 'text' : 'password'}
                    placeholder="Re-enter your password"
                    className="w-full bg-gray-2/50 dark:bg-form-input text-black dark:text-white rounded-xl border border-stroke dark:border-strokedark py-3 pl-4 pr-11 outline-none focus:border-primary focus:ring-2 focus:ring-primary/20 text-sm font-medium transition-all"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((v) => !v)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer transition-colors"
                  >
                    {showConfirmPw ? <MdVisibilityOff className="text-lg" /> : <MdVisibility className="text-lg" />}
                  </button>
                </div>
                {errors.confirmPassword && (
                  <p className="text-meta-1 text-xs mt-1.5 font-medium">
                    {errors.confirmPassword.message}
                  </p>
                )}
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3 rounded-xl bg-primary text-white text-sm font-bold hover:bg-primary/90 disabled:opacity-50 transition-all shadow-md shadow-primary/20 cursor-pointer"
              >
                {submitting ? 'Setting Password...' : 'Set Password & Activate Account'}
              </button>
            </form>

            <div className="text-center pt-1">
              <Link
                to="/login"
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500 hover:text-primary transition-colors"
              >
                <MdArrowBack className="text-sm" />
                Back to Sign In
              </Link>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default SetPassword;
