import { useEffect, useState } from 'react';
import Header from '../components/Header';
import Sidebar from '../components/Sidebar';
import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'react-toastify';
import { OfflineBanner } from '../components/OfflineNoticeCard';
import { ErrorBoundary } from '../components/common/ErrorBoundary';

const DefaultLayout = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    const getTimeoutMs = () => {
      const mins = Number(localStorage.getItem('inactivityTimeoutMinutes') ?? 30);
      return Number.isFinite(mins) && mins > 0 ? mins * 60 * 1000 : 0;
    };

    let timer: ReturnType<typeof setTimeout> | null = null;
    const resetTimer = () => {
      if (timer) clearTimeout(timer);
      const ms = getTimeoutMs();
      if (!ms) return;
      timer = setTimeout(() => {
        localStorage.removeItem('token');
        toast.info('Session expired due to inactivity. Please sign in again.');
        navigate('/login');
      }, ms);
    };

    const events = ['mousemove', 'keydown', 'click', 'scroll', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    window.addEventListener('inactivity-setting-changed', resetTimer);
    resetTimer();

    return () => {
      if (timer) clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      window.removeEventListener('inactivity-setting-changed', resetTimer);
    };
  }, [navigate]);

  return (
    <div className="dark:bg-boxdark-2 dark:text-bodydark">
      <div className="flex h-screen overflow-hidden">
        <Sidebar sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
        <div className="relative flex flex-1 flex-col overflow-y-auto overflow-x-hidden">
          <OfflineBanner />
          <Header sidebarOpen={sidebarOpen} setSidebarOpen={setSidebarOpen} />
          <main>
            <div className="mx-auto overflow-none max-w-screen-2xl p-2">
              <ErrorBoundary resetKey={location.pathname + location.search}>
                <Outlet />
              </ErrorBoundary>
            </div>
          </main>
        </div>
      </div>
    </div>
  );
};

export default DefaultLayout;
