import React, { useContext, useEffect, useState, useRef, useMemo } from 'react';
import { UserContext } from '../../UserContext';
import PricingV3BasisCard from '../../components/PricingV3BasisCard';
import { toast } from 'react-toastify';
import {
  IconButton,
  TextField,
  Tabs,
  Tab,
  Dialog,
  DialogContent,
  DialogActions,
  DialogTitle,
} from '@mui/material';
import CloseIcon from '@mui/icons-material/Close';
import EditIcon from '@mui/icons-material/Edit';
import VisibilityIcon from '@mui/icons-material/Visibility';
import ElevatorOutlined from '@mui/icons-material/ElevatorOutlined';
import GifBoxOutlined from '@mui/icons-material/GifBoxOutlined';
import ApprovalOutlined from '@mui/icons-material/ApprovalOutlined';
import LocalShippingIcon from '@mui/icons-material/LocalShipping';
import LocationOnIcon from '@mui/icons-material/LocationOn';
import InfoOutlinedIcon from '@mui/icons-material/InfoOutlined';
import LocalOfferOutlinedIcon from '@mui/icons-material/LocalOfferOutlined';
import AccountBalanceWalletOutlinedIcon from '@mui/icons-material/AccountBalanceWalletOutlined';
import EventOutlinedIcon from '@mui/icons-material/EventOutlined';
import FolderOutlinedIcon from '@mui/icons-material/FolderOutlined';
import ForumOutlinedIcon from '@mui/icons-material/ForumOutlined';
import EmailOutlinedIcon from '@mui/icons-material/EmailOutlined';
import TaskAltOutlinedIcon from '@mui/icons-material/TaskAltOutlined';
import HistoryOutlinedIcon from '@mui/icons-material/HistoryOutlined';
import { formatVolume } from '../../utils/volumeUtil';
import CheckIcon from '@mui/icons-material/Check';
import MiscellaneousServicesIcon from '@mui/icons-material/MiscellaneousServices';
import { DeleteForever } from '@mui/icons-material';
import { useForm } from 'react-hook-form';
import axios from 'axios';
import { apiPath } from '../../../apiPath';
import SendQuotation from './SendQuotation';
import AppointmentScheduler from './appointmentForm';
import JobOffermodule from './jobDetailmodules/JobOffermodule';
import CommunicationLog from '../InvoicePage/Communication';
import FinanceModule from './jobDetailmodules/FinanceModule';
import QuotesActivity from '../Quotes/QuotesActivity';
import { useNavigate, useParams } from 'react-router-dom';
import Loader from '../../common/Loader';
import DocumentSelected from '../customerDetails/DocumentSelected';
import EmailLayout from '../Emailpage/EmailComponent';
import TaskPage from '../Taskcomponent/TaskPage';
import JobOfferRooms from './jobDetailmodules/JobOfferRooms';
import JobExecutionTab from './jobDetailmodules/JobExecutionTab';
import { formatCurrency } from '../../utils/currencyUtil';
import { confirmAction } from '../../components/common/ConfirmDialogHost';
import AccessibleDialog from '../../components/common/AccessibleDialog';
import { formatLabel } from '../../utils/labelUtil';
import { sanitizeSvg } from '../../utils/sanitizeUtil';
import { formatDutchPostcode } from '../../utils/dutchAddressLookup';

interface JobsliderProps {
  job?: any | null;
  onClose?: () => void;
  handler?: () => void;
  Ondelete?: () => void;
}
interface NotesFormInputs {
  _id: string;
  genralNotes: string;
  employeeNotes: string;
  customerNotes: string;
}

const ALLOWED_NEXT_STATUSES: Record<string, string[]> = {
  PENDING: ['PROCESSING', 'CANCELLED'],
  PROCESSING: ['CONFIRMED', 'EXECUTION', 'CANCELLED'],
  CONFIRMED: ['EXECUTION', 'CANCELLED'],
  EXECUTION: ['COMPLETED', 'CANCELLED'],
  COMPLETED: ['EXECUTION'],
  CANCELLED: ['PROCESSING', 'PENDING'],
  DRAFT: ['PROCESSING', 'CANCELLED'],
};

const normalizeJobStatusKey = (raw: string): string => {
  const cleaned = String(raw || 'PENDING').trim().toLowerCase();
  const aliases: Record<string, string> = {
    pending: 'PENDING',
    'first contact': 'PENDING',
    draft: 'PENDING',
    processing: 'PROCESSING',
    'quote sent': 'PROCESSING',
    valuation: 'PROCESSING',
    confirmed: 'CONFIRMED',
    scheduled: 'CONFIRMED',
    'in progress': 'EXECUTION',
    execution: 'EXECUTION',
    moving: 'EXECUTION',
    completed: 'COMPLETED',
    closed: 'COMPLETED',
    cancelled: 'CANCELLED',
    canceled: 'CANCELLED',
  };
  return aliases[cleaned] || cleaned.toUpperCase();
};

const statusOptions = [
  {
    value: 'PENDING',
    label: 'PENDING',
    desc: 'Waiting for action / review',
    dotColor: '#f59e0b',
    dotPing: true,
    badgeColor: 'bg-amber-50 text-amber-800 dark:bg-amber-950/40 dark:text-amber-300 border-amber-300 dark:border-amber-700',
  },
  {
    value: 'PROCESSING',
    label: 'PROCESSING',
    desc: 'Initial valuation & setup',
    dotColor: '#8b5cf6',
    dotPing: true,
    badgeColor: 'bg-purple-50 text-purple-800 dark:bg-purple-950/40 dark:text-purple-300 border-purple-300 dark:border-purple-700',
  },
    {
    value: 'CONFIRMED',
    label: 'CONFIRMED',
    desc: 'Quote accepted / Scheduled',
    dotColor: '#0ea5e9',
    dotPing: true,
    badgeColor: 'bg-sky-50 text-sky-800 dark:bg-sky-950/40 dark:text-sky-300 border-sky-300 dark:border-sky-700',
  },
  {
    value: 'EXECUTION',
    label: 'EXECUTION',
    desc: 'Active moving & transport',
    dotColor: '#10b981',
    dotPing: true,
    badgeColor: 'bg-emerald-50 text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-300 border-emerald-300 dark:border-emerald-700',
  },
  {
    value: 'COMPLETED',
    label: 'COMPLETED',
    desc: 'Job finished & closed',
    dotColor: '#3b82f6',
    dotPing: false,
    badgeColor: 'bg-blue/10 text-blue dark:bg-blue/20 dark:text-blue border border-blue/30 dark:border-blue/50',
  },
  {
    value: 'CANCELLED',
    label: 'CANCELLED',
    desc: 'Job cancelled / aborted',
    dotColor: '#f43f5e',
    dotPing: false,
    badgeColor: 'bg-rose-50 text-rose-800 dark:bg-rose-950/40 dark:text-rose-300 border-rose-300 dark:border-rose-700',
  },
  {
    value: 'DRAFT',
    label: 'DRAFT',
    desc: 'Draft / Quote not sent',
    dotColor: '#94a3b8',
    dotPing: false,
    badgeColor: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border-slate-300 dark:border-slate-700',
  },
];

const notify = (message: string) => toast(message);
const notifyError = (message: string) =>
  toast.error(message, {
    autoClose: 2000,
  });

const Jobslider: React.FC<JobsliderProps> = ({
  job: propJob,
  onClose,
  handler,
  Ondelete,
}) => {
  const { id: paramJobId } = useParams<{ id: string }>();
  const [fetchedJob, setFetchedJob] = useState<any>(null);
  const [loadingJob, setLoadingJob] = useState<boolean>(false);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const job = propJob || fetchedJob;
  const navigate = useNavigate();

  const fetchJobById = async (id: string) => {
    setLoadingJob(true);
    setFetchError(null);
    try {
      const response = await axios.get(`${apiPath}/api/jobs/${id}`);
      if (response.status === 200 && response.data) {
        setFetchedJob(response.data);
      } else {
        setFetchError('Job details not found.');
      }
    } catch (err: any) {
      console.error('Failed to fetch job detail in Jobslider:', err);
      setFetchError(err?.response?.data?.message || 'Failed to retrieve job details.');
    } finally {
      setLoadingJob(false);
    }
  };

  useEffect(() => {
    if (propJob) {
      setFetchedJob(null);
    } else if (paramJobId) {
      fetchJobById(paramJobId);
    }
  }, [propJob, paramJobId]);

  const handleClose = () => {
    if (typeof onClose === 'function' && propJob) {
      onClose();
    } else {
      navigate('/jobs');
    }
  };

  const [tabIndex, setTabIndex] = useState(0);
  const [isNotesModalShow, setIsNotesModalShow] = useState(false);
  const [open, setOpen] = useState(false);
  const [invoiceRefreshKey, setInvoiceRefreshKey] = useState(0);
  const {
    handleSubmit,
    register,
    setValue,
    reset,
    formState: { errors },
  } = useForm<any>();
  const [notes, setNotes] = useState<NotesFormInputs>({
    _id: '',
    genralNotes: '',
    employeeNotes: '',
    customerNotes: '',
  });
  const [appointment, setAppointment] = useState<any>([]);
  const [relocation, setRelocation] = useState<any>();
  const [selectedAppointment, setSelectedAppointment] = useState<any>(null);
  const [isAppointmentEditorOpen, setIsAppointmentEditorOpen] = useState(false);
  const [isAppointmentViewerOpen, setIsAppointmentViewerOpen] = useState(false);
  const [isdeleteBoc, setIsDeleteBox] = useState('');
  const [currentStatus, setCurrentStatus] = useState<string>(job?.status || 'PROCESSING');
  const [selectedStatus, setSelectedStatus] = useState<string>(job?.status || 'PROCESSING');
  const [isUpdatingStatus, setIsUpdatingStatus] = useState<boolean>(false);
  const [isReasonDialogOpen, setIsReasonDialogOpen] = useState<boolean>(false);
  const [reasonDialogType, setReasonDialogType] = useState<'CANCEL' | 'REOPEN'>('CANCEL');
  const [statusReason, setStatusReason] = useState<string>('');
  const [isStatusDropdownOpen, setIsStatusDropdownOpen] = useState(false);
  const [allServices, setAllServices] = useState<any[]>([]);
  const statusDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const fetchServices = async () => {
      try {
        const response = await axios.get(`${apiPath}/api/services`);
        if (response.data && Array.isArray(response.data)) {
          setAllServices(response.data);
        }
      } catch (err) {
        console.error('Error fetching service types:', err);
      }
    };
    fetchServices();
  }, []);

  const resolvedServices = useMemo(() => {
    const jobServices = job?.services || [];
    if (Array.isArray(jobServices) && jobServices.length > 0) {
      return jobServices.map((svc: any) => {
        if (typeof svc === 'object' && (svc.serviceName || svc.serviceTypeName)) {
          return svc;
        }
        const svcId = typeof svc === 'string' ? svc : svc?._id;
        const matched = allServices.find((s: any) => s._id === svcId);
        return matched || { _id: svcId, serviceName: 'Service', serviceTypeName: 'service' };
      });
    }

    // Fallback: check if relocation object contains active services
    const activeRelocationServices: any[] = [];
    const rel = job?.relocation || {};
    if (rel.movingLift_quantity > 0 || rel.movingLift_price > 0) {
      activeRelocationServices.push({
        serviceName: 'Moving Lift',
        serviceTypeName: 'movingLift',
        quantity: rel.movingLift_quantity,
        price: rel.movingLift_price,
      });
    }
    if (rel.packing_requiredHours > 0 || rel.packing_appliedPrice > 0) {
      activeRelocationServices.push({
        serviceName: 'Packing Service',
        serviceTypeName: 'packing',
        hours: rel.packing_requiredHours,
        price: rel.packing_appliedPrice,
      });
    }
    if (rel.unpacking_requiredHours > 0 || rel.unpacking_appliedPrice > 0) {
      activeRelocationServices.push({
        serviceName: 'Unpacking Service',
        serviceTypeName: 'unpacking',
        hours: rel.unpacking_requiredHours,
        price: rel.unpacking_appliedPrice,
      });
    }
    if (rel.assembling_requiredHours > 0 || rel.assembling_appliedPrice > 0) {
      activeRelocationServices.push({
        serviceName: 'Assembling Service',
        serviceTypeName: 'assembling',
        hours: rel.assembling_requiredHours,
        price: rel.assembling_appliedPrice,
      });
    }
    if (rel.disassembling_requiredHours > 0 || rel.disassembling_appliedPrice > 0) {
      activeRelocationServices.push({
        serviceName: 'Disassembling Service',
        serviceTypeName: 'disassembling',
        hours: rel.disassembling_requiredHours,
        price: rel.disassembling_appliedPrice,
      });
    }
    if (rel.storage_storageVolume > 0 || rel.storage_appliedPrice > 0) {
      activeRelocationServices.push({
        serviceName: 'Storage Service',
        serviceTypeName: 'storage',
        volume: rel.storage_storageVolume,
        price: rel.storage_appliedPrice,
      });
    }
    if (rel.insurance_quantity > 0 || rel.insurance_price > 0) {
      activeRelocationServices.push({
        serviceName: 'Insurance Protection',
        serviceTypeName: 'insurance',
        price: rel.insurance_price,
      });
    }
    if (rel.certificate_quantity > 0 || rel.certificate_price > 0) {
      activeRelocationServices.push({
        serviceName: 'Parking / Transport Certificate',
        serviceTypeName: 'certificate',
        price: rel.certificate_price,
      });
    }
    return activeRelocationServices;
  }, [job?.services, job?.relocation, allServices]);

  const { role, userData, isAdmin, hasAccess }: any = useContext(UserContext) || {};
  const openJobInvoices = useMemo(() => {
    const list = Array.isArray(job?.invoice) ? job.invoice : [];
    return list
      .filter((inv: any) => inv && !inv.isDeleted && !['draft', 'cancelled', 'void'].includes(String(inv.Status || '').toLowerCase()))
      .map((inv: any) => {
        const total = Number(inv.total) || 0;
        const paid = Number(inv.paid) || 0;
        const credited = Number(inv.credited) || 0;
        const bal = (inv.balanceDue !== undefined && !isNaN(Number(inv.balanceDue)))
          ? Math.max(0, Number(inv.balanceDue))
          : Math.max(0, Number((total - paid - credited).toFixed(2)));
        return { ...inv, balanceDue: bal };
      })
      .filter((inv: any) => inv.balanceDue > 0.005);
  }, [job?.invoice]);
  const isUserAdmin = isAdmin || role === 'Admin' || userData?.role === 'Admin';
  const canViewCommercialPrices =
    isUserAdmin ||
    role === 'Manager' ||
    (typeof hasAccess === 'function' && hasAccess('Finance'));

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (statusDropdownRef.current && !statusDropdownRef.current.contains(event.target as Node)) {
        setIsStatusDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (job?.status) {
      setCurrentStatus(job.status);
      setSelectedStatus(job.status);
    }
  }, [job?.status, job?._id]);

  const initiateStatusSave = () => {
    const target = selectedStatus.toUpperCase();
    const current = currentStatus.toUpperCase();
    if (target === current) return;

    if (target === 'CANCELLED') {
      setReasonDialogType('CANCEL');
      setStatusReason('');
      setIsReasonDialogOpen(true);
      return;
    }

    if (current === 'COMPLETED' || current === 'CANCELLED') {
      setReasonDialogType('REOPEN');
      setStatusReason('');
      setIsReasonDialogOpen(true);
      return;
    }

    executeStatusTransition('');
  };

  const executeStatusTransition = async (reasonText: string) => {
    if (!job?._id) return;
    setIsUpdatingStatus(true);
    try {
      const token = localStorage.getItem('token');
      const response = await axios.put(
        `${apiPath}/api/jobs/${job._id}/status`,
        {
          status: selectedStatus,
          reason: reasonText,
        },
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      if (response.status === 200) {
        setCurrentStatus(selectedStatus);
        if (job) job.status = selectedStatus;
        toast.success(`Job status updated to ${selectedStatus}`);
        setIsReasonDialogOpen(false);
        const openInvoicesAfterCancel = response.data?.openInvoices || openJobInvoices;
        if (selectedStatus.toUpperCase() === 'CANCELLED' && openInvoicesAfterCancel.length > 0) {
          const firstInv = openInvoicesAfterCancel[0];
          const wantsCredit = await confirmAction({
            title: 'Open Invoice on Cancelled Job',
            message: `This cancelled job has ${openInvoicesAfterCancel.length} open invoice(s) (e.g. #${firstInv.index || firstInv._id} with balance ${formatCurrency(firstInv.balanceDue || 0)}). Open the invoice now to issue a Credit Note?`,
            confirmText: 'Open Invoice / Credit Note',
            cancelText: 'Close',
          });
          if (wantsCredit && firstInv?._id) {
            navigate(`/invoice-detail/${firstInv._id}`);
            return;
          }
        }
        if (typeof handler === 'function') {
          handler();
        }
        if (job?._id) {
          fetchJobById(job._id);
        }
      }
    } catch (err: any) {
      console.error('Failed to update job status:', err);
      toast.error(err?.response?.data?.message || 'Failed to update job status');
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleChange = (_event: React.ChangeEvent<{}>, newValue: number) => {
    setTabIndex(newValue);
  };

  const handleNotesForm = async (data: any) => {
    try {
      if (notes) {
        await axios.post(`${apiPath}/api/jobNotes`, {
          ...data,
          jobId: job?._id,
          id: notes._id,
        });
        setIsNotesModalShow(false);
        handleNotes();
      } else {
        await axios.post(`${apiPath}/api/jobNotes`, {
          ...data,
          jobId: job?._id,
        });
        setIsNotesModalShow(false);
        handleNotes();
      }
    } catch (error) {
      console.error('Error during form submission:', error);
    }
  };

  const handleNotes = async () => {
    try {
      const response = await axios.get(
        `${apiPath}/api/notesListByJobId?jobId=${job?._id}`,
      );
      setNotes(response.data?.notesListByJobId);
      const fetchedNotes = response.data?.notesListByJobId;
      setValue('genralNotes', fetchedNotes?.genralNotes || '');
      setValue('employeeNotes', fetchedNotes?.employeeNotes || '');
      setValue('customerNotes', fetchedNotes?.customerNotes || '');
    } catch (error) {
      console.error('Error fetching notes:', error);
    }
  };

  const getAppointments = async () => {
    const jobId = job?._id;
    if (!jobId) {
      setAppointment([]);
      return;
    }
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get(
        `${apiPath}/api/appointment?jobId=${jobId}`,
        {
          headers: token ? { Authorization: `Bearer ${token}` } : {},
        }
      );
      setAppointment(response.data || []);
    } catch (error) {
      console.error('Error fetching appointments:', error);
    }
  };

  const transformData = (data: Record<string, any>) => {
    const transformedData: Record<string, any> = {};
    Object.entries(data).forEach(([key, value]) => {
      const [prefix, ...rest] = key.split('_');
      const fieldName = rest.join('_');
      if (!transformedData[prefix]) {
        transformedData[prefix] = {};
      }
      transformedData[prefix][fieldName] = value;
    });
    return transformedData;
  };

  const handleClickOutside = (event: any) => {
    if (event.target.id === 'modalBackdrop') {
      setIsDeleteBox('');
    }
  };

  async function deleteappointment() {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.delete(`${apiPath}/api/appointment/${isdeleteBoc}`, {
        headers: token ? { Authorization: `Bearer ${token}` } : {},
      });
      if (response.data && response.data.success) {
        setIsDeleteBox('');
        getAppointments();
        notify('Appointment deleted successfully');
      } else {
        notifyError('Error while deleting appointment');
      }
    } catch (error: any) {
      console.error('Error deleting appointment:', error);
      notifyError(
        error?.response?.data?.msg ||
        error?.response?.data?.message ||
        'Error while deleting appointment'
      );
    }
  }

  useEffect(() => {
    if (job) {
      handleNotes();
      getAppointments();
      if (job.relocation) {
        setRelocation(transformData(job?.relocation));
      } else {
        setRelocation(null);
      }
    }
  }, [job]);

  const formatDate = (date: any) => {
    if (!date) return '';
    try {
      if (typeof date === 'string' && /^\d{4}-\d{2}-\d{2}/.test(date)) {
        const [y, m, d] = date.slice(0, 10).split('-').map(Number);
        const localD = new Date(y, m - 1, d, 12, 0, 0);
        return new Intl.DateTimeFormat('en-GB', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
        }).format(localD).toUpperCase();
      }
      return new Intl.DateTimeFormat('en-GB', {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
      }).format(new Date(date)).toUpperCase();
    } catch {
      return String(date);
    }
  };

  const formatTime = (timeVal: any) => {
    if (!timeVal) return '';
    if (typeof timeVal === 'string') {
      if (timeVal.includes('T')) {
        return timeVal.slice(11, 16);
      }
      if (/^\d{1,2}:\d{2}/.test(timeVal)) {
        return timeVal.length === 4 ? `0${timeVal}` : timeVal.slice(0, 5);
      }
    }
    try {
      const d = new Date(timeVal);
      if (!isNaN(d.getTime())) {
        return d.toISOString().slice(11, 16);
      }
    } catch { }
    return String(timeVal);
  };

  const handleNotesFormSubmission = (data: NotesFormInputs) => {
    handleNotesForm(data);
  };

  if (loadingJob && !job) {
    return (
      <div className="flex h-screen items-center justify-center bg-white dark:bg-boxdark p-12">
        <Loader />
      </div>
    );
  }

  if (fetchError || (!job && !loadingJob)) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[450px] p-12 bg-white dark:bg-boxdark rounded-2xl border border-slate-200 dark:border-strokedark m-6 space-y-4 text-center">
        <div className="w-12 h-12 rounded-full bg-rose-50 dark:bg-rose-950/40 text-rose-500 flex items-center justify-center font-bold text-xl">
          !
        </div>
        <div>
          <h3 className="text-base font-bold text-slate-800 dark:text-white">
            {fetchError || 'Job Not Found'}
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            The requested job ID could not be loaded or may not exist.
          </p>
        </div>
        <button
          type="button"
          onClick={() => navigate('/jobs')}
          className="px-5 py-2.5 rounded-xl text-xs font-bold bg-primary text-white hover:bg-primary/90 transition shadow-sm cursor-pointer"
        >
          Back to Jobs List
        </button>
      </div>
    );
  }
  const formatHours = (value: any) => {
    const parsed = parseFloat(value);
    return !isNaN(parsed) ? parsed.toFixed(2) : "0.00";
  };
  const allTabsConfig = [
    { id: 'description', label: 'Description', icon: <InfoOutlinedIcon fontSize="small" /> },
    { id: 'offers', label: 'Offers', icon: <LocalOfferOutlinedIcon fontSize="small" />, commercialOnly: true },
    { id: 'financial', label: 'Financial', icon: <AccountBalanceWalletOutlinedIcon fontSize="small" />, commercialOnly: true },
    { id: 'appointments', label: 'Appointments', icon: <EventOutlinedIcon fontSize="small" /> },
    { id: 'execution', label: 'Execution', icon: <LocalShippingIcon fontSize="small" /> },
    { id: 'documents', label: 'Documents', icon: <FolderOutlinedIcon fontSize="small" /> },
    { id: 'communication', label: 'Communication', icon: <ForumOutlinedIcon fontSize="small" /> },
    { id: 'email', label: 'Email', icon: <EmailOutlinedIcon fontSize="small" /> },
    { id: 'task', label: 'Task', icon: <TaskAltOutlinedIcon fontSize="small" /> },
    { id: 'activity', label: 'Activity', icon: <HistoryOutlinedIcon fontSize="small" /> },
  ];
  const tabsConfig = allTabsConfig.filter((t) => !t.commercialOnly || canViewCommercialPrices);
  const activeTabId = tabsConfig[tabIndex]?.id || 'description';

  return (
    <div className="shadow-xl top-0 right-0 h-full left-0 bg-slate-50/70 dark:bg-boxdark-2 p-4 md:p-6 overflow-y-auto transition-all font-sans text-slate-800 dark:text-white space-y-5">
      {/* Header Bar */}
      <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-200/80 dark:border-strokedark">
        <div>
          <div className="flex items-center gap-3">
            <h2 className="text-xl md:text-2xl font-black tracking-tight text-slate-900 dark:text-white">
              {job?.customer?.firstName} {job?.customer?.lastName}
            </h2>
            {job?.index && (
              <span className="px-2.5 py-1 rounded-xl bg-slate-200/60 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-mono text-xs font-bold border border-slate-300/50 dark:border-slate-700">
                #{job.index}
              </span>
            )}
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                (currentStatus || '').toLowerCase() === 'execution' || (currentStatus || '').toLowerCase() === 'in progress'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-500/20 dark:text-emerald-300 border border-emerald-300 dark:border-emerald-800'
                  : (currentStatus || '').toLowerCase() === 'confirmed'
                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-500/20 dark:text-sky-300 border border-sky-300 dark:border-sky-800'
                    : (currentStatus || '').toLowerCase() === 'completed'
                    ? 'bg-[#eff6ff] text-[#1d4ed8] dark:bg-blue/15 dark:text-blue border border-[#bfdbfe] dark:border-blue/30'
                    : (currentStatus || '').toLowerCase() === 'cancelled'
                      ? 'bg-rose-100 text-rose-800 dark:bg-rose-500/20 dark:text-rose-300 border border-rose-300 dark:border-rose-800'
                      : (currentStatus || '').toLowerCase() === 'draft'
                        ? 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700'
                        : (currentStatus || '').toLowerCase() === 'processing'
                          ? 'bg-purple-100 text-purple-800 dark:bg-purple-500/20 dark:text-purple-300 border border-purple-300 dark:border-purple-800'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-300 border border-amber-300 dark:border-amber-800'
              }`}
            >
              <span className="w-1.5 h-1.5 rounded-full bg-current animate-pulse"></span>
              {formatLabel(currentStatus) || 'PENDING'}
            </span>
          </div>
        </div>

        <IconButton
          onClick={handleClose}
          className="bg-white dark:bg-boxdark shadow-xs border border-slate-200/80 dark:border-strokedark hover:bg-slate-100 dark:hover:bg-slate-700 transition-all text-slate-600 dark:text-slate-300 cursor-pointer"
        >
          <CloseIcon fontSize="small" />
        </IconButton>
      </div>

      {/* Executive Financial Overview Cards */}
      {/* <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="bg-white dark:bg-boxdark p-4 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-xs text-center">
          <p className="text-xs font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Expected Profit
          </p>
          <p className="text-xl font-black text-emerald-600 dark:text-emerald-400 mt-1">
            € 0,00
          </p>
        </div>
        <div className="bg-white dark:bg-boxdark p-4 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-xs text-center">
          <p className="text-xs font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Expected Turnover
          </p>
          <p className="text-xl font-black text-blue-600 dark:text-blue-400 mt-1">
            € 0,00
          </p>
        </div>
        <div className="bg-white dark:bg-boxdark p-4 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-xs text-center">
          <p className="text-xs font-extrabold text-slate-400 dark:text-slate-500 uppercase tracking-wider">
            Expected Costs
          </p>
          <p className="text-xl font-black text-slate-700 dark:text-slate-300 mt-1">
            € 0,00
          </p>
        </div>
      </div> */}

      {/* Segmented Navigation Tabs */}
      <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-1.5 shadow-xs">
        <Tabs
          value={tabIndex}
          onChange={handleChange}
          variant="scrollable"
          scrollButtons="auto"
          indicatorColor="primary"
          textColor="primary"
          sx={{
            minHeight: '42px',
            '& .MuiTabs-indicator': {
              height: '3px',
              borderRadius: '3px 3px 0 0',
            },
            '& .MuiTab-root': {
              minHeight: '42px',
              padding: '8px 16px',
              fontSize: '13px',
              fontWeight: 800,
              textTransform: 'none',
              borderRadius: '12px',
              gap: '6px',
              color: '#64748b',
              '&.Mui-selected': {
                color: '#3c50e0',
                backgroundColor: 'rgba(60, 80, 224, 0.08)',
              },
            },
          }}
        >
          {tabsConfig.map((item, index) => (
            <Tab
              key={index}
              label={
                <div className="flex items-center gap-2">
                  {item.icon}
                  <span>{item.label}</span>
                </div>
              }
            />
          ))}
        </Tabs>
      </div>

      {/* Tab Panels */}
      {activeTabId === 'description' && (
        <div className="space-y-6">
          {canViewCommercialPrices && (
            <PricingV3BasisCard calculationBasis={(job as any)?.calculationBasis} />
          )}
          {/* Action Buttons Bar */}
          <div className="flex flex-wrap items-center gap-3 bg-white dark:bg-boxdark p-4 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-xs">
            <button
              type="button"
              onClick={() => navigate(`/intake/job/${job._id}`)}
              className="px-4 py-2.5 rounded-xl bg-primary hover:bg-primary/90 text-white font-bold text-xs shadow-xs transition-all active:scale-95 cursor-pointer"
            >
              {job?.status !== 'execution' ? 'Start valuation' : 'Re-valuation'}
            </button>
            <AppointmentScheduler
              allAppointments={getAppointments}
              jobId={job && job._id}
            />
            {canViewCommercialPrices && (
              <>
                <button
                  type="button"
                  onClick={() => setOpen(true)}
                  className="px-4 py-2.5 rounded-xl border border-primary text-primary hover:bg-primary/10 font-bold text-xs transition-all cursor-pointer"
                >
                  Send Quote
                </button>
                <SendQuotation
                  open={open}
                  onClose={() => setOpen(false)}
                  job={job}
                />
              </>
            )}

            {/* Red Mark Area: Custom Styled Dropdown with Save button */}
            <div className="ml-auto flex items-center gap-2 pl-3 border-l border-slate-200 dark:border-slate-700">
              <span className="text-xs font-bold text-slate-500 dark:text-slate-400 whitespace-nowrap">
                Update Status:
              </span>

              <div className="relative" ref={statusDropdownRef}>
                {/* Trigger Button */}
                <button
                  type="button"
                  disabled={isUpdatingStatus || !isUserAdmin}
                  onClick={() => {
                    if (isUserAdmin) setIsStatusDropdownOpen((prev) => !prev);
                  }}
                  className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold uppercase tracking-wider border shadow-xs transition-all ${isUserAdmin ? 'cursor-pointer active:scale-95' : 'cursor-default'} select-none ${statusOptions.find((o) => o.value === selectedStatus.toUpperCase())?.badgeColor ||
                    'bg-slate-100 text-slate-800 border-slate-200'
                    }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${statusOptions.find((o) => o.value === selectedStatus.toUpperCase())?.dotPing ? 'animate-pulse' : ''
                      }`}
                    style={{
                      backgroundColor: statusOptions.find((o) => o.value === selectedStatus.toUpperCase())?.dotColor || '#94a3b8'
                    }}
                  />
                  <span>{selectedStatus}</span>
                  {isUserAdmin && (
                    <svg
                      className={`w-3.5 h-3.5 transition-transform duration-200 opacity-60 ${isStatusDropdownOpen ? 'rotate-180' : ''
                        }`}
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                    >
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M19 9l-7 7-7-7" />
                    </svg>
                  )}
                </button>

                {/* Custom Options Popover Menu */}
                {isStatusDropdownOpen && (
                  <div className="absolute right-0 top-full mt-2 w-56 bg-white dark:bg-boxdark rounded-2xl shadow-xl border border-slate-200/90 dark:border-strokedark p-1.5 z-50 animate-in fade-in zoom-in-95 duration-150">
                    <div className="px-2.5 py-1 text-[10px] font-bold text-slate-400 uppercase tracking-wider">
                      Allowed Next Statuses
                    </div>
                    {(() => {
                      const normCurr = normalizeJobStatusKey(currentStatus);
                      const allowedNext = ALLOWED_NEXT_STATUSES[normCurr] || [];
                      const visibleOptions = statusOptions.filter(
                        (opt) => opt.value === normCurr || allowedNext.includes(opt.value),
                      );
                      return visibleOptions.map((opt) => {
                        const isSelected = selectedStatus.toUpperCase() === opt.value;
                        const isCurrent = opt.value === normCurr;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => {
                              setSelectedStatus(opt.value);
                              setIsStatusDropdownOpen(false);
                            }}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs font-semibold text-left transition-all cursor-pointer ${isSelected
                                ? 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-white font-bold'
                                : 'hover:bg-slate-50 dark:hover:bg-slate-800/60 text-slate-700 dark:text-slate-300'
                              }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <span
                                className="w-2.5 h-2.5 rounded-full flex-shrink-0"
                                style={{ backgroundColor: opt.dotColor }}
                              />
                              <div>
                                <div className="text-xs font-bold leading-tight">
                                  {opt.label}{isCurrent ? ' (Current)' : ''}
                                </div>
                                <div className="text-[10px] text-slate-400 font-normal leading-tight mt-0.5">
                                  {opt.desc}
                                </div>
                              </div>
                            </div>
                            {isSelected && (
                              <CheckIcon style={{ fontSize: 16 }} className="text-primary flex-shrink-0 ml-2" />
                            )}
                          </button>
                        );
                      });
                    })()}
                  </div>
                )}
              </div>

              {/* Save & Cancel buttons shown ONLY when status is changed */}
              {selectedStatus.toUpperCase() !== currentStatus.toUpperCase() && (
                <div className="flex items-center gap-1.5 animate-fadeIn">
                  <button
                    type="button"
                    onClick={() => setSelectedStatus(currentStatus)}
                    disabled={isUpdatingStatus}
                    className="px-2.5 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    onClick={initiateStatusSave}
                    disabled={isUpdatingStatus}
                    className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs shadow-sm transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                  >
                    <CheckIcon style={{ fontSize: 15 }} />
                    <span>{isUpdatingStatus ? 'Saving...' : 'Save'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Relocation, Hours & Rates Metrics */}
          {relocation && (
            <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 shadow-xs space-y-5">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-strokedark">
                <LocalShippingIcon className="text-primary" fontSize="small" />
                <span>Package: {job?.package?.name || job?.package?.name || 'Fixed Full Service'} </span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Summary Card */}
                <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    Summary
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Total Volume</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatVolume(relocation.relocation?.totalVolume, 2, " m³")}
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Distance</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {relocation.relocation?.distance ?? 0} km
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Movers</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {relocation.relocation?.movers ?? 0}
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Handyman</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {relocation.relocation?.handyman ?? relocation.total?.handyman ?? 0}
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Packers</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {relocation.packing?.requiredPackers ?? relocation.relocation?.packers ?? 0}
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Unpackers</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {relocation.unpacking?.requiredPackers ?? relocation.relocation?.unpackers ?? 0}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Hours Card */}
                <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3">
                  <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                    Estimated Hours
                  </h4>
                  <div className="grid grid-cols-2 gap-2 text-xs">
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Total Hours</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatHours(relocation.relocation?.requiredHours) ?? formatHours(relocation.hours?.hours) ?? 0} hrs
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Travel Time</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatHours(relocation.relocation?.travelTime) ?? formatHours(relocation.hours?.travelTime) ?? 0} hrs
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Assembling</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatHours(relocation.assembling?.requiredHours) ?? formatHours(relocation.hours?.assemblingHours) ?? 0} hrs
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Disassembly</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatHours(relocation.disassembling?.requiredHours) ?? formatHours(relocation.hours?.disassemblyHours) ?? 0} hrs
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Packing</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatHours(relocation.packing?.requiredHours) ?? formatHours(relocation.hours?.packingHours) ?? 0} hrs
                      </span>
                    </div>
                    <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                      <span className="text-slate-400 block font-medium">Unpacking</span>
                      <span className="font-extrabold text-slate-900 dark:text-white">
                        {formatHours(relocation.unpacking?.requiredHours) ?? formatHours(relocation.hours?.unpackingHours) ?? 0} hrs
                      </span>
                    </div>
                  </div>
                </div>

                {/* Rates Card (hidden for Crew/Driver/Staff without Finance access) */}
                {canViewCommercialPrices && (
                  <div className="bg-slate-50/70 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3">
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400">
                      Rates Structure
                    </h4>
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                        <span className="text-slate-400 block font-medium">Cubic Meter</span>
                        <span className="font-extrabold text-primary">
                          {formatCurrency(relocation.relocation?.pricePerMeterCubic ?? relocation.rates?.cubicMeter ?? 0)}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                        <span className="text-slate-400 block font-medium">Travel Time</span>
                        <span className="font-extrabold text-primary">
                          {formatCurrency(relocation.relocation?.pricePerHour ?? relocation.rates?.travelTime ?? 0)}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                        <span className="text-slate-400 block font-medium">Distance</span>
                        <span className="font-extrabold text-primary">
                          {formatCurrency(relocation.relocation?.pricePerKilometer ?? relocation.rates?.distance ?? 0)}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                        <span className="text-slate-400 block font-medium">Disassembly</span>
                        <span className="font-extrabold text-primary">
                          {formatCurrency(relocation.disassembling?.appliedPrice ?? relocation.rates?.disassemblyHours ?? 0)}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                        <span className="text-slate-400 block font-medium">Assembly</span>
                        <span className="font-extrabold text-primary">
                          {formatCurrency(relocation.assembling?.appliedPrice ?? relocation.rates?.assemblyHours ?? 0)}
                        </span>
                      </div>
                      <div className="bg-white dark:bg-boxdark p-2.5 rounded-lg border border-slate-200/60 dark:border-strokedark">
                        <span className="text-slate-400 block font-medium">Packing</span>
                        <span className="font-extrabold text-primary">
                          {formatCurrency(relocation.packing?.appliedPrice ?? relocation.rates?.packingHours ?? 0)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Selected Services / Service Types Breakdown */}
          <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 shadow-xs space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-strokedark">
              <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
                <MiscellaneousServicesIcon className="text-primary" fontSize="small" />
                <span>Selected Service Types</span>
                <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-900/30 text-primary border border-blue-200 dark:border-blue-800">
                  {resolvedServices.length} {resolvedServices.length === 1 ? 'Service' : 'Services'}
                </span>
              </h3>
              {job?.status !== 'execution' && (
                <button
                  type="button"
                  onClick={() => navigate(`/intake/job/${job?._id}?step=services`)}
                  className="text-xs font-bold text-primary hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <EditIcon style={{ fontSize: 13 }} />
                  <span>Modify in Valuation</span>
                </button>
              )}
            </div>

            {resolvedServices.length === 0 ? (
              <div className="p-5 text-center rounded-xl border border-dashed border-slate-200 dark:border-strokedark bg-slate-50/50 dark:bg-meta-4/10 space-y-1.5">
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  No additional service types selected for this job.
                </p>
                <button
                  type="button"
                  onClick={() => navigate(`/intake/job/${job?._id}?step=services`)}
                  className="text-xs font-bold text-primary hover:underline cursor-pointer"
                >
                  + Select Services via Valuation
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3.5">
                {resolvedServices.map((service: any, idx: number) => {
                  const sName = service.serviceName || formatLabel(service.serviceTypeName) || 'Service';
                  const sType = formatLabel(service.serviceTypeName || 'service');
                  const sPrice = service.price ?? service.appliedPrice ?? 0;
                  const sHours = service.hours ? `${service.hours} hrs` : null;
                  const sQty = service.quantity ? `Qty: ${service.quantity}` : null;
                  const sVol = service.volume ? formatVolume(service.volume, 2, " m³") : null;

                  return (
                    <div
                      key={service._id || idx}
                      className="p-3.5 rounded-xl border border-slate-200/80 dark:border-strokedark bg-gradient-to-br from-white to-slate-50 dark:from-boxdark dark:to-meta-4/20 shadow-xs flex items-center gap-3 hover:border-primary/50 transition-all"
                    >
                      <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900/40 text-primary flex items-center justify-center shrink-0">
                        {service.icon ? (
                          <div
                            className="w-6 h-6 flex items-center justify-center [&>svg]:w-6 [&>svg]:h-6 [&>svg]:fill-primary"
                            dangerouslySetInnerHTML={{ __html: sanitizeSvg(service.icon) }}
                          />
                        ) : (
                          <MiscellaneousServicesIcon fontSize="small" />
                        )}
                      </div>
                      <div className="min-w-0 flex-1">
                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          {sName}
                        </h4>
                        <div className="flex flex-wrap items-center gap-1.5 mt-0.5">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            {sType}
                          </span>
                          {sHours && (
                            <span className="text-[10px] font-bold bg-slate-100 dark:bg-meta-4 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-300">
                              {sHours}
                            </span>
                          )}
                          {sQty && (
                            <span className="text-[10px] font-bold bg-slate-100 dark:bg-meta-4 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-300">
                              {sQty}
                            </span>
                          )}
                          {sVol && (
                            <span className="text-[10px] font-bold bg-slate-100 dark:bg-meta-4 px-1.5 py-0.5 rounded text-slate-600 dark:text-slate-300">
                              {sVol}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Valuation Rooms Breakdown Component */}
          <JobOfferRooms job={job} type="offer" />

          {/* Load & Unload Transport Route */}
          <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2 pb-3 border-b border-slate-100 dark:border-strokedark">
              <LocationOnIcon className="text-primary" fontSize="small" />
              <span>Load & Unload Transport Route ("The Address")</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {[
                { ...job?.load, type: 'Load / Origin', isLoad: true },
                ...(job?.unload ? [{ ...job?.unload, type: 'Unload / Destination', isLoad: false }] : [])
              ].map((item: any, index: number) => (
                <div
                  key={index}
                  className={`p-4 rounded-2xl border ${item.isLoad
                    ? 'bg-blue-50/40 dark:bg-blue-950/20 border-blue-200/80 dark:border-blue-900/40'
                    : 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-900/40'
                    } space-y-3 text-xs`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-black uppercase tracking-wider text-xs ${item.isLoad
                        ? 'text-blue-700 dark:text-blue-300'
                        : 'text-emerald-700 dark:text-emerald-300'
                        }`}
                    >
                      {item.type}
                    </span>
                    <span className="font-bold bg-white dark:bg-boxdark px-2.5 py-0.5 rounded-lg border border-slate-200/60 dark:border-strokedark text-slate-700 dark:text-slate-300">
                      {item.typeOfProperty || 'Property'}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <p className="font-extrabold text-slate-900 dark:text-white text-sm">
                      {[
                        `${item.street || 'N/A'} ${item.houseNumber || ''}${item.addition ? ` ${item.addition}` : ''}`.trim(),
                        `${item.postcode ? `${formatDutchPostcode(item.postcode)} ` : ''}${item.city || ''}`.trim(),
                        item.country || '',
                      ]
                        .filter(Boolean)
                        .join(', ')}
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Floor {item.floor || '0'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-slate-500 pt-2 border-t border-slate-200/60 dark:border-strokedark">
                    {item.hasElevator && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                        <ElevatorOutlined fontSize="small" /> Elevator ({item.distanceToLift || 0}m lift, {item.distanceToApartment || 0}m apt)
                      </span>
                    )}
                    {item.deliveringBoxes && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                        <GifBoxOutlined fontSize="small" /> Box Delivery
                      </span>
                    )}
                    {item.applyForPermit && (
                      <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-slate-300">
                        <ApprovalOutlined fontSize="small" /> Permit
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Job Notes */}
          <div className="bg-white dark:bg-boxdark p-5 rounded-2xl border border-slate-200/80 dark:border-strokedark shadow-xs">
            <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-100 dark:border-strokedark">
              <h3 className="font-extrabold text-base text-slate-900 dark:text-white flex items-center gap-2">
                <span>Job Notes</span>
              </h3>
              {isUserAdmin && (
                <button
                  type="button"
                  className="px-3.5 py-1.5 rounded-xl border border-primary text-primary hover:bg-primary/10 font-bold text-xs transition-all cursor-pointer"
                  onClick={() => setIsNotesModalShow(true)}
                >
                  Edit Notes
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                  General Notes
                </p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {notes?.genralNotes || 'No notes added'}
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Employee Notes
                </p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {notes?.employeeNotes || 'No notes added'}
                </p>
              </div>
              <div className="bg-slate-50 dark:bg-slate-800/40 p-4 rounded-xl border border-slate-100 dark:border-slate-800">
                <p className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-1">
                  Customer Notes
                </p>
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  {notes?.customerNotes || 'No notes added'}
                </p>
              </div>
            </div>
          </div>

          {/* Edit Notes Dialog */}
          <Dialog
            open={isNotesModalShow}
            onClose={() => setIsNotesModalShow(false)}
            maxWidth="sm"
            fullWidth
            PaperProps={{
              className:
                'rounded-2xl dark:bg-boxdark border border-slate-200 dark:border-strokedark shadow-2xl p-2',
            }}
          >
            <div className="p-4">
              <DialogTitle className="text-xl font-extrabold text-slate-900 dark:text-white px-2">
                Edit Job Notes
              </DialogTitle>
              <DialogContent className="px-2 py-4">
                <form
                  onSubmit={handleSubmit(handleNotesFormSubmission)}
                  className="space-y-4"
                >
                  <div>
                    <TextField
                      label="General notes"
                      variant="outlined"
                      fullWidth
                      margin="normal"
                      multiline
                      minRows={2}
                      {...register('genralNotes', {
                        required: 'General notes are required',
                      })}
                      error={!!errors.genralNotes}
                      helperText={
                        errors.genralNotes ? (errors.genralNotes.message as string) : ''
                      }
                      InputProps={{ className: 'rounded-xl text-xs' }}
                    />
                  </div>

                  <div>
                    <TextField
                      label="Notes for the employee"
                      variant="outlined"
                      margin="normal"
                      fullWidth
                      multiline
                      minRows={2}
                      {...register('employeeNotes')}
                      InputProps={{ className: 'rounded-xl text-xs' }}
                    />
                  </div>

                  <div>
                    <TextField
                      label="Notes for the customer"
                      variant="outlined"
                      margin="normal"
                      fullWidth
                      multiline
                      minRows={2}
                      {...register('customerNotes')}
                      InputProps={{ className: 'rounded-xl text-xs' }}
                    />
                  </div>

                  <DialogActions className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100 dark:border-strokedark">
                    <button
                      type="button"
                      onClick={() => {
                        setIsNotesModalShow(false);
                        reset();
                      }}
                      className="px-4 py-2 text-xs font-semibold rounded-xl border border-slate-200 dark:border-strokedark text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-5 py-2 text-xs font-bold rounded-xl bg-primary hover:bg-primary/90 text-white shadow-md transition-all"
                    >
                      Save Notes
                    </button>
                  </DialogActions>
                </form>
              </DialogContent>
            </div>
          </Dialog>

          {/* Customer Information Card */}
          <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 shadow-xs space-y-4">
            <h3 className="text-base font-extrabold text-slate-900 dark:text-white uppercase tracking-wider pb-3 border-b border-slate-100 dark:border-strokedark">
              CUSTOMER INFORMATION :
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Customer Details */}
              <div className="bg-slate-50/50 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-2 text-xs">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white capitalize pb-1">
                  {job?.customer?.typeOfCustomer || job?.customer?.type || 'Customer'} Details :
                </h4>
                {job?.customer?._id && (
                  <a
                    className="cursor-pointer text-primary font-bold hover:underline block pb-1"
                    onClick={() => navigate(`/customers/${job.customer._id}`)}
                  >
                    Go to customer
                  </a>
                )}
                {[
                  { label: 'Name', value: `${job?.customer?.salutation || ''} ${job?.customer?.firstName || ''} ${job?.customer?.lastName || ''}`.trim(), noCapitalize: true },
                  { label: 'Gender', value: job?.customer?.gender, noCapitalize: false },
                  { label: 'Contact', value: job?.customer?.contact, noCapitalize: true, isTel: true },
                  { label: 'Language', value: job?.customer?.taal, noCapitalize: false },
                  { label: 'Email', value: job?.customer?.email, noCapitalize: true, isMail: true },
                  { label: 'Type', value: job?.customer?.typeOfCustomer, noCapitalize: false },
                  { label: 'Contact No', value: job?.customer?.contact, noCapitalize: true, isTel: true },
                  { label: 'Mobile No.', value: job?.customer?.mobile, noCapitalize: true, isTel: true },
                ].map(({ label, value, noCapitalize, isMail, isTel }) => (
                  <div key={label} className="flex gap-4 text-slate-600 dark:text-slate-300 font-medium">
                    <p className="w-24 font-bold text-slate-500">{label}:</p>
                    {isMail && value ? (
                      <a href={`mailto:${value}`} className="text-primary hover:underline font-semibold truncate">
                        {value}
                      </a>
                    ) : isTel && value ? (
                      <a href={`tel:${value}`} className="text-primary hover:underline font-semibold">
                        {value}
                      </a>
                    ) : (
                      <p className={`text-slate-900 dark:text-white font-semibold ${noCapitalize ? '' : 'capitalize'}`}>{value || 'N/A'}</p>
                    )}
                  </div>
                ))}
              </div>

              {/* Address Details */}
              <div className="bg-slate-50/50 dark:bg-slate-800/30 p-4 rounded-xl border border-slate-100 dark:border-slate-800 space-y-3 text-xs">
                <h4 className="font-bold text-sm text-slate-900 dark:text-white capitalize">
                  Address :
                </h4>
                {job?.customer?.address && job.customer.address.length > 0 ? (
                  job.customer.address.map((item: any, index: number) => (
                    <div key={index} className="space-y-1 bg-white dark:bg-boxdark p-3 rounded-xl border border-slate-200/60 dark:border-strokedark">
                      <h5 className="font-bold text-slate-700 dark:text-slate-300 capitalize">{item.addressType}</h5>
                      <p className="text-slate-900 dark:text-white font-medium capitalize">
                        {item.floor ? `${item.floor} Floor ` : ''}{item.houseNumber || '0'} {item.addition || ''} {item.street || ''} {item.city || ''} {item.country || ''}
                      </p>
                      <p className="text-slate-500 font-medium">{item.typeOfProperty}</p>
                    </div>
                  ))
                ) : (
                  <p className="text-slate-400">N/A</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Tab 1: Offers */}
      {activeTabId === 'offers' && canViewCommercialPrices && (
        <JobOffermodule
          type="offer"
          job={job}
          onRefresh={typeof handler === 'function' ? handler : () => paramJobId && fetchJobById(paramJobId)}
        />
      )}

      {/* Tab 2: Financial */}
      {activeTabId === 'financial' && canViewCommercialPrices && (
        <div className="space-y-6">
          <FinanceModule
            data={job?.package}
            job={job}
            onSuccess={() => {
              setInvoiceRefreshKey((k) => k + 1);
              if (typeof handler === 'function') {
                handler();
              }
              if (paramJobId) {
                fetchJobById(paramJobId);
              }
            }}
          />
          <JobOffermodule
            type="invoice"
            job={job}
            onRefresh={typeof handler === 'function' ? handler : () => paramJobId && fetchJobById(paramJobId)}
            refreshKey={invoiceRefreshKey}
          />
        </div>
      )}

      {/* Tab 3: Appointments */}
      {activeTabId === 'appointments' && (
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-5 shadow-xs space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-slate-100 dark:border-strokedark">
            <div>
              <h3 className="text-lg font-black text-slate-900 dark:text-white">
                Scheduled Appointments
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Manage dates, teams, and departure schedules for this job.
              </p>
            </div>
            <AppointmentScheduler
              allAppointments={getAppointments}
              jobId={job && job._id}
            />
          </div>

          {/* Executive Table for Appointments */}
          {appointment && appointment.length > 0 ? (
            <div className="overflow-x-auto rounded-xl border border-slate-200/80 dark:border-strokedark">
              <table className="w-full text-left text-xs text-slate-600 dark:text-slate-300">
                <thead className="bg-slate-50/80 dark:bg-slate-800/60 uppercase text-[11px] font-bold text-slate-500 dark:text-slate-400 border-b border-slate-200/80 dark:border-strokedark">
                  <tr>
                    <th className="py-3.5 px-4">Type</th>
                    <th className="py-3.5 px-4">Date</th>
                    <th className="py-3.5 px-4">Time Window</th>
                    <th className="py-3.5 px-4">Departure Location</th>
                    <th className="py-3.5 px-4">Assigned Team</th>
                    <th className="py-3.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {appointment.map((item: any) => {
                    const typeUpper = (item.appointmentType || 'OTHER').toUpperCase();
                    let badgeStyle = 'bg-slate-100 text-slate-700 border-slate-200';
                    if (typeUpper === 'MOVE') badgeStyle = 'bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/40 dark:text-blue-300 dark:border-blue-800';
                    if (typeUpper === 'PACKING') badgeStyle = 'bg-purple-50 text-purple-700 border-purple-200 dark:bg-purple-950/40 dark:text-purple-300 dark:border-purple-800';
                    if (typeUpper === 'LOADING') badgeStyle = 'bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800';
                    if (typeUpper === 'UNPACKING') badgeStyle = 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800';

                    return (
                      <tr
                        key={item._id}
                        className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3.5 px-4">
                          <span className={`px-2.5 py-1 rounded-full text-[11px] font-extrabold border uppercase tracking-wider ${badgeStyle}`}>
                            {item.appointmentType || 'Appointment'}
                          </span>
                        </td>
                        <td className="py-3.5 px-4 font-extrabold text-slate-900 dark:text-white whitespace-nowrap">
                          {formatDate(item.date)}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-700 dark:text-slate-200 whitespace-nowrap">
                          {formatTime(item.startTime)} - {formatTime(item.endTime)}
                        </td>
                        <td className="py-3.5 px-4 max-w-xs truncate font-medium text-slate-800 dark:text-slate-200">
                          {item.departureLocation || 'N/A'}
                        </td>
                        <td className="py-3.5 px-4 font-bold text-slate-800 dark:text-slate-200 whitespace-nowrap">
                          <div className="flex items-center gap-1.5">
                            <span className="bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700">
                              {item.assignedEmployees?.length ?? 0} Staff
                            </span>
                            {(!item.assignedEmployees || item.assignedEmployees.length === 0 || item.status === 'Draft') ? (
                              <span className="bg-amber-50 text-amber-700 border border-amber-200 dark:bg-amber-950/40 dark:text-amber-300 dark:border-amber-800 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider">
                                Draft
                              </span>
                            ) : (
                              <span className="bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300 dark:border-emerald-800 px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider">
                                Scheduled
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-right whitespace-nowrap">
                          <div className="flex items-center justify-end gap-1">
                            <IconButton
                              size="small"
                              onClick={() => {
                                setSelectedAppointment(item);
                                setIsAppointmentViewerOpen(true);
                              }}
                              className="text-slate-500 hover:text-primary"
                              title="View Details"
                            >
                              <VisibilityIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => {
                                setSelectedAppointment(item);
                                setIsAppointmentEditorOpen(true);
                              }}
                              className="text-slate-500 hover:text-primary"
                              title="Edit Appointment"
                            >
                              <EditIcon fontSize="small" />
                            </IconButton>
                            <IconButton
                              size="small"
                              onClick={() => setIsDeleteBox(item._id)}
                              className="text-rose-500 hover:text-rose-700"
                              title="Delete Appointment"
                            >
                              <DeleteForever fontSize="small" />
                            </IconButton>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="p-12 text-center text-slate-400 text-xs font-medium">
              There are no appointments scheduled for this job.
            </div>
          )}

          <AppointmentScheduler
            allAppointments={getAppointments}
            jobId={job && job._id}
            appointmentToEdit={selectedAppointment}
            open={isAppointmentEditorOpen}
            onClose={() => {
              setIsAppointmentEditorOpen(false);
              setSelectedAppointment(null);
            }}
            hideTriggerButton
          />

          <AppointmentScheduler
            allAppointments={getAppointments}
            jobId={job && job._id}
            appointmentToEdit={selectedAppointment}
            open={isAppointmentViewerOpen}
            onClose={() => {
              setIsAppointmentViewerOpen(false);
              setSelectedAppointment(null);
            }}
            hideTriggerButton
            viewOnly
          />

          {/* Delete Confirmation Modal */}
          {isdeleteBoc && (
            <div
              id="modalBackdrop"
              className="fixed inset-0 flex items-center justify-center z-50 bg-black/60 backdrop-blur-xs p-4"
              onClick={handleClickOutside}
            >
              <div
                className="bg-white dark:bg-boxdark p-6 rounded-2xl shadow-2xl z-50 max-w-md w-full border border-slate-200 dark:border-strokedark space-y-4"
                onClick={(e) => e.stopPropagation()}
              >
                <h3 className="font-black text-lg text-rose-600 dark:text-rose-400">
                  Delete Appointment?
                </h3>
                <p className="text-xs font-medium text-slate-600 dark:text-slate-300">
                  Are you sure you want to delete this scheduled appointment? This action cannot be undone.
                </p>

                <div className="flex items-center justify-end gap-3 pt-2">
                  <button
                    type="button"
                    className="px-4 py-2 rounded-xl text-xs font-bold text-slate-600 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 transition-all cursor-pointer"
                    onClick={() => setIsDeleteBox('')}
                  >
                    Cancel
                  </button>
                  <button
                    type="button"
                    className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 shadow-md transition-all cursor-pointer"
                    onClick={() => deleteappointment()}
                  >
                    Confirm Delete
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Tab 4: Execution */}
      {activeTabId === 'execution' && (
        <JobExecutionTab
          job={job}
          onRefresh={() => {
            if (job?._id) fetchJobById(job._id);
            if (typeof handler === 'function') handler();
          }}
        />
      )}

      {/* Tab 5: Documents */}
      {activeTabId === 'documents' && (
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-4 shadow-xs">
          <DocumentSelected id={job?.customer?._id} />
        </div>
      )}

      {/* Tab 6: Communication */}
      {activeTabId === 'communication' && (
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-4 shadow-xs">
          <CommunicationLog id={job?._id} />
        </div>
      )}

      {/* Tab 7: Email */}
      {activeTabId === 'email' && (
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-4 shadow-xs">
          <EmailLayout
            customerId={job?.customer?._id}
            offerId={job?.offer[0]?._id || ''}
          />
        </div>
      )}

      {/* Tab 8: task / Tasks */}
      {activeTabId === 'task' && (
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-4 shadow-xs">
          <TaskPage jobId={job._id} />
        </div>
      )}

      {/* Tab 9: Activity */}
      {activeTabId === 'activity' && (
        <div className="bg-white dark:bg-boxdark rounded-2xl border border-slate-200/80 dark:border-strokedark p-4 shadow-xs">
          <QuotesActivity invoiceData={job?.offer[0]} />
        </div>
      )}

      {/* State Machine Transition Reason Dialog */}
      <AccessibleDialog
        open={isReasonDialogOpen}
        onClose={() => {
          setIsReasonDialogOpen(false);
          setSelectedStatus(currentStatus);
        }}
        title={reasonDialogType === 'CANCEL' ? 'Job Cancellation Reason' : 'Reopen Job Reason'}
        description={
          reasonDialogType === 'CANCEL'
            ? 'A documented cancellation reason (at least 5 characters) is required to cancel this job.'
            : 'An auditable reason (at least 5 characters) is required to reopen this job.'
        }
        maxWidthClass="max-w-md"
      >
        <div className="space-y-4">
          {reasonDialogType === 'CANCEL' && openJobInvoices.length > 0 && (
            <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800/40 text-amber-900 dark:text-amber-200 text-xs space-y-1">
              <div className="font-bold">
                Warning: {openJobInvoices.length} open invoice(s) linked to this job!
              </div>
              <p className="text-amber-800 dark:text-amber-300 leading-relaxed">
                {openJobInvoices.map((inv: any) => `#${inv.index || inv._id} (${formatCurrency(inv.balanceDue)})`).join(', ')}. Cancelling will prompt you to issue a Credit Note.
              </p>
            </div>
          )}

          <div>
            <label
              htmlFor="job-transition-reason"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
            >
              Reason <span className="text-rose-500">*</span>
            </label>
            <textarea
              id="job-transition-reason"
              rows={3}
              placeholder="Document reason for audit log..."
              value={statusReason}
              onChange={(e) => setStatusReason(e.target.value)}
              className="w-full rounded-xl border border-slate-300 dark:border-strokedark bg-white dark:bg-meta-4 px-3.5 py-2.5 text-sm text-slate-800 dark:text-white placeholder:text-slate-400 focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20 resize-y"
            />
            <div className="mt-1 flex justify-between text-[11px] text-slate-400">
              <span>Minimum 5 characters</span>
              <span>{statusReason.trim().length} / 5+ chars</span>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100 dark:border-strokedark">
            <button
              type="button"
              onClick={() => {
                setIsReasonDialogOpen(false);
                setSelectedStatus(currentStatus);
              }}
              className="px-4 py-2 rounded-xl border border-slate-200 dark:border-strokedark text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={statusReason.trim().length < 5 || isUpdatingStatus}
              onClick={() => executeStatusTransition(statusReason)}
              className={`px-4 py-2 rounded-xl text-xs font-bold text-white shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition cursor-pointer ${
                reasonDialogType === 'CANCEL'
                  ? 'bg-rose-600 hover:bg-rose-700'
                  : 'bg-primary hover:bg-primary/90'
              }`}
            >
              {isUpdatingStatus
                ? 'Transitioning...'
                : reasonDialogType === 'CANCEL'
                ? 'Confirm Cancellation'
                : 'Confirm Transition'}
            </button>
          </div>
        </div>
      </AccessibleDialog>
    </div>
  );
};

export default Jobslider;
