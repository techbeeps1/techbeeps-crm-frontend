import { lazy } from 'react';

const Customers = lazy(() => import('../pages/customers'));
const Communication = lazy(() => import('../pages/communication'));
const CustomerDetail = lazy(() => import('../pages/customerDetails/CustomerDetail.jsx'));
const NotificationCard = lazy(() => import('../Notification/NotificationPage'));
const Agentslist = lazy(() => import('../agents/Agentslist'));
const NewInvoice = lazy(() => import('../pages/InvoicePage/NewInvoice'));
const EditInvoice = lazy(() => import('../pages/InvoicePage/Editinvoice.jsx'));
const NewOffer = lazy(() => import('../pages/Quotes/NewOffer.jsx'));
const Editoffer = lazy(() => import('../pages/Quotes/Editoffer.jsx'));
const OfferDetail = lazy(() => import('../pages/Quotes/OfferDetail.jsx'));
const Method = lazy(() => import('../pages/Methods/Method.jsx'));
const HrmPage = lazy(() => import('../pages/HRM/HrmPage.jsx'));
const MyLeavesPage = lazy(() => import('../pages/HRM/MyLeavesPage.jsx'));
const MyHoursPage = lazy(() => import('../pages/HRM/MyHoursPage.jsx'));
const MyDeclarationsPage = lazy(() => import('../pages/HRM/MyDeclarationsPage.jsx'));
const InvoiceDetailpage = lazy(() => import('../pages/InvoicePage/InvoiceDetailpage.jsx'));
const TaskPage = lazy(() => import('../pages/Taskcomponent/TaskPage.jsx'));
const JobDetailPage = lazy(() => import('../pages/Jobpage/JobDetailPage.js'));
const DataComponent = lazy(() => import('../pages/DynamicData/DataComponent.js'));
const Calendar = lazy(() => import('../pages/Calendar'));
const Profile = lazy(() => import('../pages/Profile'));
const Settings = lazy(() => import('../pages/Settings'));
const PricingSettingsPage = lazy(() => import('../pages/Admin/PricingSettings/PricingSettingsPage'));
const Services = lazy(() => import('../pages/Admin/Services.js'));
const ResourcesPage = lazy(() => import('../pages/Resources/ResourcesPage.js'));
const LeadsPage = lazy(() => import('../pages/LeadsPage.js'));
const LeadDetail = lazy(() => import('../pages/UserLeads/LeadDetail.js'));
const OffersPage = lazy(() => import('../pages/OffersPage.jsx'));
const InvoiceListPage = lazy(() => import('../pages/InvoiceListPage.jsx'));
const Jobslider = lazy(() => import('../pages/Jobpage/Jobslider.js'));
const WorkPage = lazy(() => import('../pages/Work/WorkPage'));
const DamageClaimsPage = lazy(() => import('../pages/DamageClaims/DamageClaimsPage.jsx'));

const coreRoutes = [
  {
    path: '/work',
    title: 'Work',
    access: 'Work',
    component: WorkPage,
  },
  {
    path: '/calendar',
    title: 'Calender',
    access: 'Planning',
    component: Calendar,
  },
  {
    path: '/profile',
    title: 'Profile',
    component: Profile,
  },
  {
    path: '/tasks',
    title: 'Tasks',
    access: 'Tasks',
    component: TaskPage,
  },
  {
    path: '/task',
    title: 'Tasks',
    access: 'Tasks',
    component: TaskPage,
  },
  {
    path: '/offer/:Id',
    title: 'editoffer',
    access: 'Finance',
    component: Editoffer,
  },
  {
    path: '/offer-detail/:Id',
    title: 'offer-detail',
    access: 'Finance',
    component: OfferDetail,
  },
  {
    path: '/new_offer',
    title: 'newoffer',
    access: 'Finance',
    component: NewOffer,
  },
  {
    path: '/jobs',
    title: 'jobs',
    access: 'Jobs',
    component: JobDetailPage,
  },
  {
    path: '/jobs/:id',
    title: 'jobs details',
    access: 'Jobs',
    component: Jobslider,
  },
  {
    path: '/data',
    title: 'data',
    access: 'Features',
    component: DataComponent,
  },
  {
    path: '/customers',
    title: 'customers',
    access: 'Customer',
    component: Customers,
  },
  {
    path: '/leads',
    title: 'customers',
    access: 'Leads',
    component: LeadsPage,
  },
  {
    path: '/customers/:id',
    title: 'customerDetail',
    access: 'Customer',
    component: CustomerDetail,
  },
  {
    path: '/leads/:id',
    title: 'Detail',
    access: 'Leads',
    component: LeadDetail,
  },
  {
    path: '/quotes',
    title: 'Quotes',
    access: 'Finance',
    component: OffersPage,
  },
  {
    path: '/invoices',
    title: 'Invoices',
    access: 'Finance',
    component: InvoiceListPage,
  },
  {
    path: '/newinvoice',
    title: 'newinvoice',
    access: 'Finance',
    component: NewInvoice,
  },
  {
    path: '/invoice/:Id',
    title: 'editinvoice',
    access: 'Finance',
    component: EditInvoice,
  },
  {
    path: '/invoice-detail/:Id',
    title: 'invoiceDetail',
    access: 'Finance',
    component: InvoiceDetailpage,
  },
  {
    path: '/resources',
    title: 'resources',
    access: 'Resources',
    component: ResourcesPage,
  },
  {
    path: '/claims',
    title: 'Damage Claims',
    access: 'Claims',
    component: DamageClaimsPage,
  },
  {
    path: '/HRM',
    title: 'HRM',
    access: 'HRM',
    component: HrmPage,
  },
  {
    path: '/my-leaves',
    title: 'My Leaves',
    component: MyLeavesPage,
  },
  {
    path: '/my-hours',
    title: 'My Hours',
    component: MyHoursPage,
  },
  {
    path: '/my-declarations',
    title: 'My Declarations',
    component: MyDeclarationsPage,
  },
  {
    path: '/dropdownNotification',
    title: 'dropdownNotification',
    component: NotificationCard,
  },
  {
    path: '/communication',
    title: 'communication',
    component: Communication,
  },
  {
    path: '/settings',
    title: 'Settings',
    access: 'Settings',
    component: Settings,
  },
  {
    path: '/settings/pricing-rules',
    title: 'Pricing Rules (v3)',
    access: 'Settings',
    component: PricingSettingsPage,
  },
  {
    path: '/settings/services',
    title: 'Settings',
    access: 'Settings',
    component: Services,
  },
  {
    path: '/settings/workflows',
    title: 'workflows',
    access: 'Settings',
    component: Method,
  },
  {
    path: '/agents',
    title: 'Agents',
    access: 'HRM',
    component: Agentslist,
  },
];

const routes = [...coreRoutes];
export default routes;
