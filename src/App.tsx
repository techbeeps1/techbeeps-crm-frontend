import { Suspense, lazy, useEffect, useState, useContext } from 'react';
import { Route, Routes, Navigate, useLocation } from 'react-router-dom';
import ErrorBoundary from './components/common/ErrorBoundary';
import { Toaster } from 'react-hot-toast';
import Loader from './common/Loader';
import routes from './routes';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import 'simple-datatables/src/css/style.css';
import { UserContext } from './UserContext';
import { NetworkStatusProvider } from './context/NetworkStatusContext';
import ConfirmDialogHost from './components/common/ConfirmDialogHost';
import axios from 'axios';
import { apiPath } from '../apiPath';

const DefaultLayout = lazy(() => import('./layout/DefaultLayout'));
const ECommerce = lazy(() => import('./pages/Dashboard/ECommerce'));
const ReportsPage = lazy(() => import('./pages/Reports/ReportsPage'));
const AcceptQuotation = lazy(() => import('./pages/ActivityModule/AcceptQuotation'));
const UserRoot = lazy(() => import('./pages/Authentication/UserRoot'));
const ThankYouPage = lazy(() => import('./pages/ActivityModule/ThankYouPage'));
const ValuationPage = lazy(() => import('./pages/Valuation/ValuationPage'));
const NotFound = lazy(() => import('./pages/NotFound'));
const SetPassword = lazy(() => import('./pages/Authentication/SetPassword'));

const ProtectedRoute = ({
  access,
  children,
}: {
  access?: string;
  children: React.ReactNode;
}) => {
  const { userData, isAdmin, hasAccess }: any = useContext(UserContext) || {};

  if (!access) return <>{children}</>;

  const canAccess = () => {
    const universalModules = [
      'Profile',
      'Communication',
      'Notifications',
      'My Leaves',
      'Leave',
      'Leaves',
      'My Hours',
      'Hours',
      'My Declarations',
      'Declarations',
      'Declaration',
    ];
    if (access && universalModules.includes(access)) return true;
    if (isAdmin || userData?.role === 'Admin') return true;
    if (typeof hasAccess === 'function') return hasAccess(access);
    const list = userData?.access || [];
    if (access === 'Jobs' || access === 'To do') {
      return list.includes('Jobs') || list.includes('To do');
    }
    return list.includes(access);
  };

  if (!canAccess()) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

function App() {
  const location = useLocation();
  const [loading, setLoading] = useState<boolean>(true);
  const [token, setToken] = useState<boolean>(false);

  useEffect(() => {
    let mounted = true;
    try {
      localStorage.removeItem('token');
    } catch {}
    axios
      .get(`${apiPath}/user/session`, { withCredentials: true })
      .then((res) => {
        if (!mounted) return;
        if (res.data?.authenticated && res.data?.user) {
          localStorage.setItem('user', JSON.stringify(res.data.user));
          setToken(true);
        } else {
          setToken(false);
        }
      })
      .catch(() => {
        if (mounted) setToken(false);
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <NetworkStatusProvider>
      {loading ? (
        <div className="h-screen">
          <Loader />
        </div>
      ) : (
        <>
          <Toaster
            position="top-right"
            reverseOrder={false}
            containerClassName="overflow-auto"
          />
          <ToastContainer />
          <ConfirmDialogHost />
          <ErrorBoundary resetKey={location.pathname + location.search}>
          <Suspense fallback={<div className="h-screen"><Loader /></div>}>
          <Routes>
            {token ? (
              <>
                <Route element={<DefaultLayout />}>
                  <Route
                    path="/"
                    element={
                      <ProtectedRoute access="Dashboard">
                        <ECommerce />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/reports"
                    element={
                      <ProtectedRoute access="Dashboard">
                        <ReportsPage />
                      </ProtectedRoute>
                    }
                  />
                  {routes.map(({ path, component: Component, access }: any) => (
                    <Route
                      path={path}
                      key={path}
                      element={
                        <Suspense fallback={<Loader />}>
                          <ProtectedRoute access={access}>
                            <Component />
                          </ProtectedRoute>
                        </Suspense>
                      }
                    />
                  ))}
                  <Route path="/login" element={<Navigate to="/" replace />} key="auth-login-redirect" />
                  <Route path="*" element={<NotFound />} key="root-not-found" />
                </Route>
                <Route path="/intake/:type/:Id/" element={<ValuationPage />} />
                <Route path="/intake" element={<ValuationPage />} />
              </>
            ) : (
              <>
                <Route path="/" element={<Navigate to="/login" />} key="root-home-redirect" />
                <Route path="/login" element={<UserRoot />} key="root-login" />
                <Route path="*" element={<NotFound isAuthenticated={false} />} key="public-not-found" />
              </>
            )}

            <Route path="/quotes/accept/:invoiceId" element={<AcceptQuotation />} />
            <Route path="/thankyou" element={<ThankYouPage />} />
            <Route path="/set-password" element={<SetPassword />} />
          </Routes>
          </Suspense>
          </ErrorBoundary>
        </>
      )}
    </NetworkStatusProvider>
  );
}

export default App;
