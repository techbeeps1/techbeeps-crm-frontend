import { useContext, useEffect, useRef, useState } from 'react';
import { useTranslation } from '../utils/i18n';
import { NavLink, useLocation } from 'react-router-dom';
import { UserContext } from '../UserContext';
import { GiAutoRepair } from "react-icons/gi";
import { LiaFileInvoiceSolid } from "react-icons/lia";
import { HiOutlineDocumentAdd } from "react-icons/hi";
import {
  Dashboard,
  Assessment,
  People,
  Settings,
  Notifications,
  AttachMoney,
  CalendarMonth,
  Task,
  AssignmentTurnedIn,
  AccessTime,
  Receipt,
  KeyboardArrowDown,
  KeyboardArrowRight,
  Menu,
  MenuOpen,
  Close,
  Inventory2,
  Gavel,
} from '@mui/icons-material';

import {
  UserGroupIcon,
  ClipboardDocumentListIcon,
  ChatBubbleLeftRightIcon,
  BriefcaseIcon,
} from '@heroicons/react/24/outline';

import { FaUsersCog, FaUserCircle } from 'react-icons/fa';
import { resolveLogoUrl, fetchCompanyLogo } from '../utils/logoUtil';

interface SidebarProps {
  sidebarOpen: boolean;
  setSidebarOpen: (arg: boolean) => void;
}

interface MenuItem {
  label: string;
  path?: string;
  access?: string;
  icon?: React.ReactNode;
  children?: MenuItem[];
}

const Sidebar = ({ sidebarOpen, setSidebarOpen }: SidebarProps) => {
  const { t } = useTranslation();
  const location = useLocation();

  const { pathname, search } = location;
  const { userData, isAdmin, hasAccess }: any = useContext(UserContext);

  const trigger = useRef<any>(null);
  const sidebar = useRef<any>(null);

  const [openMenus, setOpenMenus] = useState<string[]>([]);

  // collapse state
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(() => {
    return localStorage.getItem('sidebar-collapsed') === 'true';
  });

  const [logoUrl, setLogoUrl] = useState<string>(() => {
    const cached = typeof window !== 'undefined' ? localStorage.getItem('logoUrl') : null;
    return (cached && cached.startsWith('http')) ? resolveLogoUrl(cached) : resolveLogoUrl();
  });

  useEffect(() => {
    fetchCompanyLogo().then((url) => {
      if (url) setLogoUrl(url);
    });

    const handleLogoUpdate = (e: any) => {
      if (e.detail) setLogoUrl(resolveLogoUrl(e.detail));
    };
    window.addEventListener('logoUpdated', handleLogoUpdate);
    return () => window.removeEventListener('logoUpdated', handleLogoUpdate);
  }, []);

  // Track mobile viewport (< 1024px)
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    return typeof window !== 'undefined' ? window.innerWidth < 1024 : false;
  });

  useEffect(() => {
    const handleResize = () => {
      setIsMobile(window.innerWidth < 1024);
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Auto-close mobile sidebar on route change
  useEffect(() => {
    if (isMobile && sidebarOpen) {
      setSidebarOpen(false);
    }
  }, [pathname, isMobile]);

  // Close mobile sidebar on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && sidebarOpen) {
        setSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [sidebarOpen]);

  // hover expand state
  const [hovered, setHovered] = useState(false);

  // final sidebar state
  const isExpanded = isMobile || !sidebarCollapsed || hovered;

  // save collapse state
  useEffect(() => {
    localStorage.setItem('sidebar-collapsed', String(sidebarCollapsed));
  }, [sidebarCollapsed]);

  // close outside click
  useEffect(() => {
    const clickHandler = ({ target }: MouseEvent) => {
      if (!sidebar.current || !trigger.current) return;

      if (
        !sidebarOpen ||
        sidebar.current.contains(target) ||
        trigger.current.contains(target)
      )
        return;

      setSidebarOpen(false);
    };

    document.addEventListener('click', clickHandler);

    return () => document.removeEventListener('click', clickHandler);
  }, [sidebarOpen]);

  const isRouteActive = (
    path?: string
  ) => {
    if (!path) return false;

    // split query string
    const [routePath, query] =
      path.split('?');

    // path match
    if (pathname !== routePath) {
      return false;
    }

    // if no query param
    if (!query) {
      return search === '';
    }

    // compare query string
    return search === `?${query}`;
  };

  const menuItems: MenuItem[] = [
    {
      label: 'Dashboard',
      path: '/',
      access: 'Dashboard',
      icon: <Dashboard />,
    },
    {
      label: 'Work',
      path: '/work',
      access: 'Work',
      icon: <AssignmentTurnedIn />,
    },
    {
      label: 'Lead',
      path: '/leads',
      access: 'Leads',
      icon: <UserGroupIcon className="h-5 w-5" />,
    },
    {
      label: 'Customers',
      path: '/customers',
      access: 'Customer',
      icon: <FaUsersCog />,
    },
    {
      label: 'Valuation',
      path: '/intake',
      access: 'Jobs',
      icon: <HiOutlineDocumentAdd />,
    },
    {
      label: 'Quotes',
      path: '/quotes',
      access: 'Finance',
      icon: <AttachMoney />,
    },


    {
      label: 'Jobs',
      path: '/jobs',
      access: 'Jobs',
      icon: <ClipboardDocumentListIcon className="h-5 w-5" />,
    },
    {
      label: 'Planning',
      path: '/calendar',
      access: 'Planning',
      icon: <CalendarMonth />,
    },
    {
      label: 'Invoices',
      path: '/invoices',
      access: 'Finance',
      icon: <LiaFileInvoiceSolid className="h-5 w-5" />,
    },
    {
      label: 'Task',
      path: '/tasks',
      access: 'Tasks',
      icon: <Task />,
    },
    {
      label: 'Resources',
      path: '/resources',
      access: 'Resources',
      icon: <Inventory2 />,
    },
    {
      label: 'Claims',
      path: '/claims',
      access: 'Claims',
      icon: <Gavel />,
    },
    {
      label: 'HRM',
      path: '/HRM',
      access: 'HRM',
      icon: <FaUsersCog />,
    },
    {
      label: 'My Hours',
      path: '/my-hours',
      icon: <AccessTime />,
    },
    {
      label: 'My Leaves',
      path: '/my-leaves',
      icon: <CalendarMonth />,
    },
    {
      label: 'My Declarations',
      path: '/my-declarations',
      icon: <Receipt />,
    },
    {
      label: 'Communication',
      path: '/communication',
      icon: <ChatBubbleLeftRightIcon className="h-5 w-5" />,
    },
    {
      label: 'Notifications',
      path: '/dropdownNotification',
      icon: <Notifications />,
    },
    {
      label: 'Profile',
      path: '/profile',
      icon: <FaUserCircle />,
    },
    {
      label: 'Reports',
      path: '/reports',
      access: 'Dashboard',
      icon: <Assessment />,
    },
    {
      label: 'Settings',
      icon: <Settings />,
      children: [
        {
          label: 'Settings',
          path: '/settings',
          access: 'Settings',
          icon: <Settings />,
        },
        {
          label: 'Pricing Rules (v3)',
          path: '/settings/pricing-rules',
          access: 'Settings',
          icon: <AttachMoney />,
        },
        {
          label: 'Features',
          path: '/data',
          access: 'Features',
          icon: <GiAutoRepair />,
        },
      ],
    },
  ];

  const toggleMenu = (label: string) => {
    setOpenMenus((prev) =>
      prev.includes(label) ? prev.filter((x) => x !== label) : [...prev, label],
    );
  };

  const isParentActive = (children?: MenuItem[]) => {
    return children?.some((child) => pathname === child.path);
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-40 bg-black/60 backdrop-blur-xs transition-opacity duration-300 lg:hidden"
          aria-hidden="true"
        />
      )}

    <aside
      ref={sidebar}
      onMouseEnter={() => {
        if (!isMobile && sidebarCollapsed) {
          setHovered(true);
        }
      }}
      onMouseLeave={() => {
        if (!isMobile && sidebarCollapsed) {
          setHovered(false);
        }
      }}
      className={`
      fixed top-0 left-0 z-50
      h-screen bg-slate-950
      border-r border-slate-800
      shadow-2xl overflow-y-hidden
      transition-all duration-300 ease-in-out
       flex flex-col bg-black lg:static
      ${isExpanded ? 'w-[280px]' : 'w-[80px]'}

      ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}
    `}
    >
      {/* Header */}
      <div className="h-[75px] border-b border-slate-800 px-4 flex items-center justify-between">
        <div className="flex items-center gap-3 overflow-hidden">
          {isExpanded ? (
            logoUrl ? (
              <div className="h-10 max-w-[170px] flex items-center">
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="max-h-full max-w-full object-contain"
                  onError={() => {
                    if (logoUrl !== resolveLogoUrl()) {
                      setLogoUrl(resolveLogoUrl());
                    } else {
                      setLogoUrl('');
                    }
                  }}
                />
              </div>
            ) : (
              <>
                <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center text-white text-lg font-bold shrink-0 shadow-sm shadow-primary/30">
                  C
                </div>
                <div>
                  <span className="block text-white text-base font-bold tracking-tight">CRM</span>
                  <p className="text-[11px] text-slate-400">Dashboard</p>
                </div>
              </>
            )
          ) : (
            <div className="h-10 w-10 rounded-xl bg-primary flex items-center justify-center text-white text-lg font-bold shrink-0 shadow-sm shadow-primary/30">
              C
            </div>
          )}
        </div>

        {/* On Mobile: Close Sidebar Button */}
        <button
          onClick={() => setSidebarOpen(false)}
          className="h-10 w-10 rounded-xl flex lg:hidden items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition"
          aria-label="Close Mobile Sidebar"
          title="Close Sidebar"
        >
          <Close />
        </button>

        {/* On Desktop: Collapse/Expand Sidebar Button */}
        <button
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          className="h-10 w-10 rounded-xl hidden lg:flex items-center justify-center text-slate-400 hover:text-white hover:bg-slate-800 transition"
          aria-label={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
          title={sidebarCollapsed ? "Expand Sidebar" : "Collapse Sidebar"}
        >
          {sidebarCollapsed ? <Menu /> : <MenuOpen />}
        </button>
      </div>

      {/* Menu */}
      <nav aria-label="Main navigation" className="p-3 overflow-y-auto h-[calc(100vh-75px)] [&::-webkit-scrollbar]:w-1
  [&::-webkit-scrollbar-track]:bg-primary/20
  [&::-webkit-scrollbar-thumb]:bg-primary">
        <ul className="space-y-2">
          {menuItems.map((item) => {
            const hasChildren = item.children?.length;

            const parentActive = isParentActive(item.children);

            const canAccess = (acc?: string) => {
              if (!acc) return true;
              const universalModules = [
                'Profile',
                'Communication',
                'Notifications',
                'My Leaves',
                'Leave',
                'Leaves',
                'My Hours',
                'Hours',
                'My Hours Overview',
                'My Declarations',
                'Declarations',
                'Declaration',
              ];
              if (universalModules.includes(acc)) return true;
              if (isAdmin || userData?.role === 'Admin') return true;
              if (typeof hasAccess === 'function') return hasAccess(acc);
              const list = userData?.access || [];
              if (acc === 'Jobs' || acc === 'To do') return list.includes('Jobs') || list.includes('To do');
              return list.includes(acc);
            };

            const isUserAdmin = isAdmin || userData?.role === 'Admin';
            if (
              (item.label === 'Work' ||
                item.label === 'My Leaves' ||
                item.path === '/my-leaves' ||
                item.label === 'My Hours' ||
                item.path === '/my-hours' ||
                item.label === 'My Declarations' ||
                item.path === '/my-declarations') &&
              isUserAdmin
            )
              return null;

            if (item.access && !canAccess(item.access))
              return null;

            if (hasChildren) {
              const visibleChildren = item.children?.filter((child) => canAccess(child.access)) || [];
              if (visibleChildren.length === 0) return null;
            }

            return (
              <li key={item.label}>
                {hasChildren ? (
                  <>
                    {/* Parent */}
                    <button
                      onClick={() => toggleMenu(item.label)}
                      className={`
                      group w-full flex items-center
                      ${isExpanded ? 'justify-between px-4' : 'justify-center'}
                      py-3 rounded-2xl transition-all duration-300
                      
                      ${parentActive
                          ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white'
                          : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                        }
                    `}
                    >
                      <div className="flex items-center gap-3">
                        {item.icon}

                        {isExpanded && (
                          <span className="font-medium whitespace-nowrap">
                            {t(item.label)}
                          </span>
                        )}
                      </div>

                      {isExpanded &&
                        (openMenus.includes(item.label) ? (
                          <KeyboardArrowDown />
                        ) : (
                          <KeyboardArrowRight />
                        ))}
                    </button>

                    {/* Child Menu */}
                    {isExpanded && (
                      <div
                        className={`overflow-hidden transition-all duration-300 ${openMenus.includes(item.label)
                          ? 'max-h-[500px] mt-2'
                          : 'max-h-0'
                          }`}
                      >
                        <ul className="ml-4 border-l border-slate-700 pl-3 space-y-2">
                          {item.children
                            ?.filter((child) => canAccess(child.access))
                            .map((child) => (
                              <li key={child.path}>
                                <NavLink
                                  to={child.path!}
                                  onClick={() => { if (isMobile) setSidebarOpen(false); }}
                                  className={() => {
                                    const isActive =
                                      isRouteActive(child.path);

                                    return `
    flex items-center gap-3
    px-4 py-2.5 rounded-xl
    transition-all duration-300

    ${isActive
                                        ? 'bg-indigo-600 text-white shadow-md'
                                        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                                      }
  `;
                                  }}
                                >
                                  {child.icon}
                                  {child.label}
                                </NavLink>
                              </li>
                            ))}
                        </ul>
                      </div>
                    )}
                  </>
                ) : (
                  <NavLink
                    to={item.path!}
                    onClick={() => { if (isMobile) setSidebarOpen(false); }}
                    className={({ isActive }) =>
                      `
                      flex items-center
                      ${isExpanded
                        ? 'gap-3 px-4 justify-start'
                        : 'justify-center'
                      }
                      py-3 rounded-2xl transition-all duration-300
                      
                      ${isActive
                        ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-lg'
                        : 'text-slate-400 hover:bg-slate-800 hover:text-white'
                      }
                    `
                    }
                  >
                    {item.icon}

                    {isExpanded && (
                      <span className="font-medium whitespace-nowrap">
                        {t(item.label)}
                      </span>
                    )}
                  </NavLink>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
    </>
  );
};

export default Sidebar;
