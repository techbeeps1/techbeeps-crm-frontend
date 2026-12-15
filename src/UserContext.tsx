import { createContext, useEffect, useRef, useState, ReactNode } from "react";
import axios from "axios";
import { apiPath, chatApiPath, chatWsUrl } from "../apiPath.tsx";
import { setSystemTimezone } from "./utils/timezoneUtil";
import { setCurrencySettings } from "./utils/currencyUtil";
import { getAvailableSettings } from "./utils/availableSettingsCache";

interface UserContextType {
  userData: any;
  setUserData: (data: any) => void;
  username: string | null;
  setUsername: (username: string | null) => void;
  id: string | null;
  setId: (id: string | null) => void;
  role: string | null;
  setRole: (role: string | null) => void;
  isAdmin: boolean;
  hasAccess: (moduleName?: string) => boolean;
  fetchProfile: () => Promise<void>;
  ws: any;
  connectToWs: any;
  logout: () => void;
  onlineUsers: Array<{ userId: string; username: string }>;
}

export const UserContext = createContext<UserContextType | undefined>(undefined);

interface UserContextProviderProps {
  children: ReactNode;
}

export function UserContextProvider({ children }: UserContextProviderProps) {
  const [username, setUsername] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved)?.username || JSON.parse(saved)?.name : null;
    } catch {
      return null;
    }
  });
  const [id, setId] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved)?.userId || JSON.parse(saved)?.id : null;
    } catch {
      return null;
    }
  });
  const [role, setRole] = useState<string | null>(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved)?.role : null;
    } catch {
      return null;
    }
  });
  const [userData, setUserData] = useState<any>(() => {
    try {
      const saved = localStorage.getItem('user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [ws, setWs] = useState<WebSocket | null>(null);
  const [wsToken, setWsToken] = useState<string | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<Array<{ userId: string; username: string }>>([]);
  const httpOnlineUsersRef = useRef<Array<{ userId: string; username: string }>>([]);
  const wsOnlineUsersRef = useRef<Array<{ userId: string; username: string }>>([]);

  const mergeOnlineUsers = () => {
    const map = new Map<string, { userId: string; username: string }>();
    for (const u of [...httpOnlineUsersRef.current, ...wsOnlineUsersRef.current]) {
      if (u?.userId) {
        map.set(String(u.userId), { userId: String(u.userId), username: u.username || 'User' });
      }
    }
    setOnlineUsers(Array.from(map.values()));
  };

  // Clean up any legacy token left in localStorage (X-02)
  useEffect(() => {
    try {
      localStorage.removeItem('token');
    } catch {}
  }, []);

  const isAdmin =
    role === 'Admin' ||
    userData?.role === 'Admin' ||
    ['admin', 'superadmin'].includes(String(role || userData?.role || '').toLowerCase());

  const hasAccess = (moduleName?: string): boolean => {
    if (!moduleName) return true;
    if (isAdmin) return true;
    const universalModules = ['Profile', 'Communication', 'Notifications', 'My Leaves', 'Leave', 'Leaves'];
    if (universalModules.includes(moduleName)) {
      return true;
    }
    const accessList = userData?.access || [];
    // Backwards compatibility for 'Jobs' / 'To do'
    if (moduleName === 'Jobs' || moduleName === 'To do') {
      return accessList.includes('Jobs') || accessList.includes('To do');
    }
    return accessList.includes(moduleName);
  };

  const fetchProfile = async () => {
    try {
      const response = await axios.get(`${apiPath}/user/session`, {
        withCredentials: true,
      });
      if (response.status === 200 && response.data?.authenticated) {
        const user = response.data.user;
        if (response.data.wsToken) {
          setWsToken(response.data.wsToken);
        }
        if (user && (user._id || user.id || user.userId || user.email || user.username)) {
          const uid = user.userId || user.id || user._id;
          const uname = user.username || user.name;
          if (uid) setId(uid);
          if (uname) setUsername(uname);
          if (user.role) setRole(user.role);
          setUserData(user);
          localStorage.setItem('user', JSON.stringify(user));
        }
        axios
          .post(`${apiPath}/api/chat/ping`, {}, { withCredentials: true })
          .then((pingRes) => {
            if (Array.isArray(pingRes.data?.onlineUsers)) {
              httpOnlineUsersRef.current = pingRes.data.onlineUsers;
              mergeOnlineUsers();
            }
          })
          .catch(() => {});
      }

      // Also sync system timezone and currency from backend
      try {
        const settingsRes = await getAvailableSettings();
        if (settingsRes.status === 200 && settingsRes.data) {
          if (settingsRes.data.timezone) {
            setSystemTimezone(settingsRes.data.timezone);
          }
          if (settingsRes.data.currency) {
            setCurrencySettings({
              code: settingsRes.data.currency,
              symbol: settingsRes.data.currencySymbol,
              position: settingsRes.data.currencyPosition,
              decimals: settingsRes.data.currencyDecimals,
            });
          }
        }
      } catch (e) {}
    } catch (error: any) {
      if (error.response?.status === 401) {
        setUsername(null);
        setId(null);
        setRole(null);
        setUserData(null);
        setWsToken(null);
        try { localStorage.removeItem('user'); } catch {}
        const p = typeof window !== 'undefined' ? window.location.pathname : '';
        const isPublicRoute = p === '/login' || p.startsWith('/quotes/accept') || p === '/thankyou';
        if (!isPublicRoute) {
          logout();
        }
      } else {
        console.error('Failed to fetch CRM user profile:', error?.message);
      }
    }
  };

  const logout = async () => {
    try {
      await axios.post(`${apiPath}/user/logout`, {}, { withCredentials: true }).catch(() => {});
      // 1. Immediately terminate active WebSocket connection
      if (ws) {
        try {
          ws.close();
        } catch (e) {}
        setWs(null);
      }

      // 2. Clear Context state
      setUsername(null);
      setId(null);
      setRole(null);
      setUserData(null);
      setOnlineUsers([]);

      // 3. Clear default Authorization header from Axios
      if (axios.defaults.headers.common) {
        delete axios.defaults.headers.common['Authorization'];
      }

      // 4. Wipe sensitive credentials & session cache while preserving user device preferences
      const rememberEmail = localStorage.getItem('remember_email');
      const systemTimezone = localStorage.getItem('systemTimezone');
      const systemTimezoneLabel = localStorage.getItem('systemTimezoneLabel');
      const colorTheme = localStorage.getItem('color-theme');

      localStorage.clear();
      sessionStorage.clear();

      if (rememberEmail) localStorage.setItem('remember_email', rememberEmail);
      if (systemTimezone) localStorage.setItem('systemTimezone', systemTimezone);
      if (systemTimezoneLabel) localStorage.setItem('systemTimezoneLabel', systemTimezoneLabel);
      if (colorTheme) localStorage.setItem('color-theme', colorTheme);
    } catch (e) {
      console.error('Error during logout cache wipe:', e);
    } finally {
      // 5. Navigate with replace only if not already on /login (prevents reload loop)
      if (typeof window !== 'undefined' && window.location.pathname !== '/login') {
        window.location.replace('/login');
      }
    }
  };

  const connectToWs = (tokenOverride?: string) => {
    const currentToken = tokenOverride || wsToken;
    if (!currentToken) return;
    try {
      if (ws && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
        return;
      }
      // Connect cleanly without embedding token in URL query
      const socket = new WebSocket(chatWsUrl);
      socket.onopen = () => {
        console.log('WebSocket connected cleanly to', chatWsUrl);
        // Authenticate via initial safe message payload (Zero token in URL)
        socket.send(JSON.stringify({ type: 'auth', token: currentToken }));
        // Request current online users as soon as socket connects
        socket.send(JSON.stringify({ type: 'getOnline' }));
      };
      socket.addEventListener('message', (ev) => {
        try {
          const data = JSON.parse(ev.data);
          if ('online' in data && Array.isArray(data.online)) {
            wsOnlineUsersRef.current = data.online;
            mergeOnlineUsers();
          }
        } catch (e) {}
      });
      setWs(socket);
      socket.onclose = (event) => {
        console.log('WebSocket closed:', event.reason);
        setWs(null);
        setTimeout(() => {
          if (wsToken) {
            connectToWs(wsToken);
          }
        }, 2000);
      };
      socket.onerror = (err) => {
        console.warn('WebSocket connection error:', err);
      };
    } catch (err) {
      console.warn('WebSocket connection skipped', err);
    }
  };

  useEffect(() => {
    const p = typeof window !== 'undefined' ? window.location.pathname : '';
    if (p !== '/login' && !p.startsWith('/quotes/accept') && p !== '/thankyou') {
      fetchProfile();
    }
  }, []);

  // Periodic HTTP presence heartbeat so Online status stays accurate on serverless hosts
  useEffect(() => {
    if (!id) return;
    const p = typeof window !== 'undefined' ? window.location.pathname : '';
    if (p === '/login' || p.startsWith('/quotes/accept') || p === '/thankyou') return;

    let cancelled = false;
    const sendHeartbeat = () => {
      axios
        .post(`${apiPath}/api/chat/ping`, {}, { withCredentials: true })
        .then((res) => {
          if (!cancelled && Array.isArray(res.data?.onlineUsers)) {
            httpOnlineUsersRef.current = res.data.onlineUsers;
            mergeOnlineUsers();
          }
        })
        .catch(() => {});
    };

    sendHeartbeat();
    const interval = setInterval(sendHeartbeat, 15000);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [id]);

  useEffect(() => {
    if (wsToken) {
      connectToWs(wsToken);
    }
    return () => {
      if (ws) {
        ws.close();
      }
    };
  }, [wsToken]);

  return (
    <UserContext.Provider
      value={{
        ws,
        connectToWs,
        logout,
        userData,
        setUserData,
        fetchProfile,
        username,
        setUsername,
        id,
        setId,
        role,
        setRole,
        isAdmin,
        hasAccess,
        onlineUsers,
      }}
    >
      {children}
    </UserContext.Provider>
  );
}
