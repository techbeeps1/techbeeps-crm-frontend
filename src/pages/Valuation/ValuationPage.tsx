import React, { useState, useEffect, useContext } from 'react';

import { Button } from '@mui/material';
import { confirmAction } from '../../components/common/ConfirmDialogHost';
import { LocalizationProvider } from '@mui/x-date-pickers';
import { AdapterDateFns } from '@mui/x-date-pickers/AdapterDateFns';
import {
  useForm,
  useFieldArray,
  FormProvider,
  FieldError,
  Watch,
} from 'react-hook-form';
import { apiPath } from '../../../apiPath';
import axios from 'axios';
import { isValidPhoneNumber } from '../../utils/phoneUtil';
import Loader from '../../common/Loader';
import AddressFrom from './formSteps/AddressFrom';
import AddressVerification from './formSteps/AddressVerification';
import ServiceSelector from './formSteps/ServiceSelector';
import SelectedRooms from './formSteps/SelectedRooms';
import MaterialNeeds from './formSteps/MaterialNeeds';
import CustomerForm from './formSteps/CustomerForm';
import NotesForm from './formSteps/NotesForm';
import PriceAgree from './formSteps/PriceAgree';
import PriceCalculation from './formSteps/PriceCalculation';
import ValuationOffer from './formSteps/ValuationOffer';
import FinalStep from './formSteps/FinalStep';
import { toast } from 'react-toastify';
import { EmailContext } from '../../EmailProvider/EmailContext';
import { useNavigate, useParams } from 'react-router-dom';
import KeyboardBackspaceIcon from '@mui/icons-material/KeyboardBackspace';
import { m } from 'framer-motion';
import { OfflineBanner } from '../../components/OfflineNoticeCard';
import {
  DEFAULT_COUNTRIES,
  DEFAULT_PROPERTY_TYPES,
  getEffectiveCountries,
  getEffectivePropertyTypes,
} from '../../utils/referenceData';
import {
  getDraftKey,
  saveIntakeDraft,
  getIntakeDraft,
  clearIntakeDraft,
  formatDraftTime,
  IntakeDraftPayload,
} from '../../utils/intakeDraftUtil';
import { buildRouteCacheKey } from '../../utils/routeCalculator';

const steps = [
  { label: 'Customer Details', heading: 'CUSTOMER' },
  { label: 'Where do you need to move from?', heading: 'THE ADDRESS' },
  { label: 'Where should unloading take place?', heading: 'THE ADDRESS' },
  { label: 'Is this address information correct?', heading: 'THE ADDRESS' },
  { label: 'Which services are required?', heading: 'SERVICES' },
  { label: 'Which rooms need to be moved?', heading: 'ROOMS' },
  { label: 'What items need to be moved?', heading: 'ROOMS' },
  { label: 'What materials are needed?', heading: 'ROOMS' },

  { label: 'Is this customer information correct?', heading: 'CUSTOMER' },
  { label: 'Important notes & reminders', heading: 'Notes' },
  // {
  //   label: 'Are there any other addresses for the move?',
  //   heading: 'THE ADDRESS',
  // },
  { label: 'Pricing Agreement', heading: 'OFFERS' },
  { label: 'Cost Calculation & Estimate', heading: 'OFFERS' },
  { label: 'Quotation Review', heading: 'OFFERS' },
  { label: 'Send Quotation to Customer', heading: 'OFFERS' },
];
const ValuationPage: React.FC = () => {
  const methods = useForm<any>();
  const [loading, setLoading] = useState(false);
  const [countries, setCountries] = useState<string[]>(DEFAULT_COUNTRIES);
  const [property, setProperty] = useState<string[]>(DEFAULT_PROPERTY_TYPES);
  const [selectedServices, setSelectedServices] = useState<number[]>([]);
  const [selectedRoom, setSelectedRoom] = useState<number[]>([]);
  const [activeStep, setActiveStep] = useState(0);
  const [services, setServices] = useState<any>([]);
  const [fetchservices, setFetchServices] = useState<any>([]);
  const [rooms, setRooms] = useState<any>([]);
  const { Id: OpenId, type: OpenType } = useParams<{
    Id: string;
    type: string;
  }>();
  const [packageData, setPackageData] = useState<any>();
  const { settings } = useContext(EmailContext) as any;
  const [appendedItemsRef, setAppendedItems] = useState<Set<string>>(new Set());

  const navigate = useNavigate();

  const notify = (message: string) => toast.success(message);
  const notifyError = (message: string) =>
    toast.error(message, {
      autoClose: 2000,
    });

  const handleBack = () => {
    if (activeStep === 12) {
      setActiveStep((prev) => prev - 2);
    } else {
      setActiveStep((prev) => prev - 1);
    }
  };

  const draftKey = getDraftKey(OpenType, OpenId);
  const [pendingDraft, setPendingDraft] = useState<IntakeDraftPayload | null>(null);

  // Check for existing unsubmitted draft on mount
  useEffect(() => {
    // Only check if not opening an existing job from backend
    if (OpenId && OpenType !== 'customer') {
      return;
    }
    const saved = getIntakeDraft(draftKey);
    if (saved && (saved.activeStep > 0 || Object.keys(saved.formData?.customer || {}).length > 0)) {
      setPendingDraft(saved);
    }
  }, [draftKey, OpenId, OpenType]);

  const handleRestoreDraft = () => {
    if (!pendingDraft) return;
    try {
      if (pendingDraft.formData) {
        methods.reset(pendingDraft.formData);
      }
      if (Array.isArray(pendingDraft.selectedServices)) {
        setSelectedServices(pendingDraft.selectedServices);
      }
      if (Array.isArray(pendingDraft.selectedRoom)) {
        setSelectedRoom(pendingDraft.selectedRoom);
      }
      if (pendingDraft.packageData) {
        setPackageData(pendingDraft.packageData);
      }
      if (typeof pendingDraft.activeStep === 'number') {
        setActiveStep(pendingDraft.activeStep);
      }
      setPendingDraft(null);
      notify('Draft restored successfully');
    } catch (err) {
      console.error('Error restoring draft:', err);
      notifyError('Failed to restore draft');
    }
  };

  const handleDiscardDraft = () => {
    clearIntakeDraft(draftKey);
    setPendingDraft(null);
    notify('Draft discarded');
  };

  // Debounced Autosave Effect (500ms)
  const watchedFormData = methods.watch();

  useEffect(() => {
    if (pendingDraft) return;

    const hasCustomer = Boolean(
      watchedFormData?.customer?.firstName ||
      watchedFormData?.customer?.lastName ||
      watchedFormData?.customer?.companyName ||
      watchedFormData?.customer?.email ||
      watchedFormData?.customer?.mobile
    );
    const hasAddress = Boolean(watchedFormData?.load?.postcode || watchedFormData?.load?.city);
    const hasServices = Array.isArray(selectedServices) && selectedServices.length > 0;
    const hasRooms = Array.isArray(selectedRoom) && selectedRoom.length > 0;

    if (!hasCustomer && !hasAddress && !hasServices && !hasRooms && activeStep === 0) {
      return;
    }

    const timer = setTimeout(() => {
      saveIntakeDraft(draftKey, {
        version: 1,
        lastSavedAt: new Date().toISOString(),
        activeStep,
        selectedServices,
        selectedRoom,
        packageData,
        formData: methods.getValues(),
      });
    }, 500);

    return () => clearTimeout(timer);
  }, [watchedFormData, activeStep, selectedServices, selectedRoom, packageData, draftKey, pendingDraft]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const stepParam = params.get('step');
    if (stepParam === 'services' || stepParam === '4') {
      setActiveStep(4);
    } else if (stepParam && !isNaN(Number(stepParam))) {
      setActiveStep(Number(stepParam));
    }
  }, []);

  useEffect(() => {
    if (fetchservices.length > 0 && services.length > 0) {
      const updatedSelectedServices = services.filter((service: any) =>
        fetchservices.some((fs: any) => (fs?._id || fs) === service._id)
      );

      setSelectedServices(updatedSelectedServices);
    }
  }, [fetchservices, services]);
  const isCustomerInactive = (cust: any) =>
    Boolean(
      cust &&
        (cust.status === 'Inactive' ||
          cust.status === 'Suspended' ||
          cust.isDeleted ||
          cust.gdprAnonymised),
    );

  const watchedCustomerForBanner = methods.watch('customer');
  const customerIsInactive = isCustomerInactive(watchedCustomerForBanner);

  const handleNext = () => {
    if (activeStep === 0) {
      const customer = methods.watch('customer');
      if (isCustomerInactive(customer)) {
        notifyError(
          'Cannot proceed with an archived or inactive customer. Please select an active customer or reactivate them first.',
        );
        return;
      }
      if (
        !customer?.typeOfCustomer &&
        !customer?.firstName &&
        !customer?.lastName &&
        !customer?.email
      ) {
        notifyError('Please add or select customer details');
        return;
      }
      const customerType = customer?.typeOfCustomer;
      if (!customerType) {
        notifyError('Select type of customer');
        return;
      } else if (
        (customerType === 'Commerical' || customerType === 'Commercial') &&
        (!customer?.companyName || !customer?.companyName.trim())
      ) {
        notifyError('Company Name is required for commercial customers');
        return;
      } else if (!customer?.firstName || !customer?.firstName.trim()) {
        notifyError('First Name is required');
        return;
      } else if (!customer?.lastName || !customer?.lastName.trim()) {
        notifyError('Last Name is required');
        return;
      } else if (!customer?.email || !customer?.email.trim()) {
        notifyError('Email is required');
        return;
      } else if (
        customer?.mobile &&
        typeof customer.mobile === 'string' &&
        customer.mobile.trim().length > 0 &&
        !isValidPhoneNumber(customer.mobile)
      ) {
        notifyError('Please enter a valid mobile number (e.g. 06 12345678 or +31 6 12345678).');
        return;
      } else if (
        customer?.contact &&
        typeof customer.contact === 'string' &&
        customer.contact.trim().length > 0 &&
        !isValidPhoneNumber(customer.contact)
      ) {
        notifyError('Please enter a valid telephone number (e.g. 010 1234567 or +31 10 1234567).');
        return;
      }

      // If existing customer profile was completed/updated in Step 0, sync to database (AT-006-3)
      if (customer?._id) {
        const token = localStorage.getItem('token');
        axios
          .put(
            `${apiPath}/customer/editCustomer/${customer._id}`,
            customer,
            { headers: token ? { Authorization: `Bearer ${token}` } : {} },
          )
          .catch((err) =>
            console.error('Failed to sync completed profile to customer:', err),
          );
      }
    }

    if (activeStep === 6) {
      if (!Array.isArray(selectedRoom) || selectedRoom.length === 0) {
        notifyError('Please add at least one room before continuing.');
        return;
      }
      const unfinishedRooms = selectedRoom.filter((room: any) => !room?.finished);
      if (unfinishedRooms.length > 0) {
        const names = unfinishedRooms
          .map((r: any) => r?.name || r?.roomTypeName || 'Room')
          .join(', ');
        notifyError(
          `Please complete items/details for ${names} before continuing (click the room card to finish it).`,
        );
        return;
      }
    }

    if (activeStep === 10) {
      const priceAgree = methods.getValues('priceAgree');
      const selectedPkg = methods.getValues('package');
      if (!priceAgree) {
        notifyError('Please select a Price Agreement (Fixed Price or On an Hourly Basis).');
        return;
      }
      if (!selectedPkg) {
        notifyError('Please select a valid Package before proceeding to Cost Calculation.');
        return;
      }
    }

    if (activeStep === 11) {
      const relocation = methods.getValues('relocation') || {};
      const vol = Number(relocation.totalVolume) || 0;
      const hours = Number(relocation.travelTime) || 0;
      const dist = Number(relocation.distance) || 0;
      const routeStatus = String(relocation.routeStatus || '');

      // UM3-024 / A3.3: Block proceeding with zero travel distance when routing failed
      if (routeStatus === 'ROUTE_ERROR' && dist <= 0) {
        notifyError('Route distance could not be calculated. Please retry "Calculate Distance & Time" or enter distance manually before proceeding.');
        return;
      }

      const cubicRate = relocation.pricePerMeterCubic;
      const hourlyRate = relocation.pricePerHour;
      const kmRate = relocation.pricePerKilometer;

      // AT-013-2: Block quote when a required price is unknown/missing
      if (vol > 0 && (cubicRate === undefined || cubicRate === null || String(cubicRate).trim() === '' || isNaN(Number(cubicRate)))) {
        notifyError('Required price for Moving Volume (m³) is missing. Please enter a rate or configure standard price in Features.');
        return;
      }

      if (hours > 0 && (hourlyRate === undefined || hourlyRate === null || String(hourlyRate).trim() === '' || isNaN(Number(hourlyRate)))) {
        notifyError('Required price for Travel Time is missing. Please enter a rate or configure standard price in Features.');
        return;
      }

      if (dist > 0 && (kmRate === undefined || kmRate === null || String(kmRate).trim() === '' || isNaN(Number(kmRate)))) {
        notifyError('Required price for Travel Distance (km) is missing. Please enter a rate or configure standard price in Features.');
        return;
      }
    }

    methods.handleSubmit(
      (data) => {
        const nextStep = activeStep + 1;
        setActiveStep(nextStep);
        saveIntakeDraft(draftKey, {
          version: 1,
          lastSavedAt: new Date().toISOString(),
          activeStep: nextStep,
          selectedServices,
          selectedRoom,
          packageData,
          formData: {
            ...data,
            services: selectedServices,
            rooms: selectedRoom,
          },
        });
      },
      (errors) => {
        console.error('Validation errors:', errors);
        const loadErrors = errors?.load as Record<string, FieldError>;

        const firstKey = Object.keys(loadErrors || {})[0];

        notifyError(
          (errors?.package?.message as string) ||
          loadErrors?.[firstKey]?.message ||
          'Please fill all required fields in the current step before proceeding.',
        );
      },
    )();
  };

  const handleJob = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${apiPath}/api/jobs/${OpenId}`);
      const jobData = response.data;
      if (!jobData) return;

      const offer = Array.isArray(jobData.offer) && jobData.offer.length > 0
        ? jobData.offer[jobData.offer.length - 1]
        : jobData.offer;

      if (offer && typeof offer === 'object') {
        const sanitizedOffer = { ...offer };
        if (sanitizedOffer.financialTemplate) {
          sanitizedOffer.financialTemplate =
            sanitizedOffer.financialTemplate?._id || sanitizedOffer.financialTemplate;
        }
        if (Array.isArray(sanitizedOffer.items)) {
          sanitizedOffer.items = sanitizedOffer.items.map((it: any) => ({
            ...it,
            salesgroup:
              it.salesgroup?._id ||
              it.salesgroup ||
              it.salesGroup?._id ||
              it.salesGroup ||
              '',
          }));
        }
        Object.entries(sanitizedOffer).forEach(([key, value]: any) => {
          if (key.toLowerCase().includes('date') && value) {
            const formattedDate = new Date(value).toISOString().split('T')[0];
            methods.setValue(`offer.${key}`, formattedDate);
          } else {
            methods.setValue(`offer.${key}`, value);
          }
        });
      }

      setFetchServices(jobData.services || []);

      setSelectedRoom(() => {
        const roomsWithFinishedStatus = jobData.rooms?.map(
          (room: any) => ({
            ...room,
            finished: true,
          }),
        );
        return roomsWithFinishedStatus || [];
      });
      methods.setValue('materials', jobData.materials || []);
      const normalizedLoad = {
        ...(jobData.load || {}),
        floor: jobData.load?.floor !== undefined && jobData.load?.floor !== null ? String(jobData.load.floor) : '',
        hasElevator: Boolean(jobData.load?.hasElevator ?? jobData.hasElevator),
      };
      const normalizedUnload = {
        ...(jobData.unload || {}),
        floor: jobData.unload?.floor !== undefined && jobData.unload?.floor !== null ? String(jobData.unload.floor) : '',
        hasElevator: Boolean(jobData.unload?.hasElevator ?? jobData.unloadElevator),
      };
      methods.setValue('load', normalizedLoad);
      methods.setValue('unload', normalizedUnload);
      methods.setValue('knownAddress', jobData.knownAddress !== undefined ? jobData.knownAddress : (jobData.unload?.city || jobData.unload?.postcode ? true : false));
      methods.setValue('customer', jobData.customer);

      if (jobData.package) {
        if (typeof jobData.package === 'object') {
          setPackageData(jobData.package);
          methods.setValue('package', jobData.package._id);
          methods.setValue('priceAgree', jobData.package.priceAgree);
        } else {
          methods.setValue('package', jobData.package);
          methods.setValue('priceAgree', jobData.priceAgree);
          axios
            .get(`${apiPath}/api/packages/${jobData.package}`)
            .then((res) => {
              if (res.data) {
                setPackageData(res.data);
                if (res.data.priceAgree) {
                  methods.setValue('priceAgree', res.data.priceAgree);
                }
              }
            })
            .catch(console.error);
        }
      }
      if (jobData.relocation) {
        const relData = jobData.relocation;
        const prefixes = [
          'relocation',
          'movingLift',
          'packing',
          'unpacking',
          'assembling',
          'certificate',
          'disassembling',
          'storage',
          'insurance',
        ];
        const unpacked: Record<string, any> = {};
        prefixes.forEach((p) => {
          unpacked[p] = {};
        });

        Object.entries(relData).forEach(([key, value]) => {
          let matched = false;
          for (const prefix of prefixes) {
            if (key.startsWith(`${prefix}_`)) {
              const subKey = key.slice(prefix.length + 1);
              unpacked[prefix][subKey] = value;
              matched = true;
              break;
            }
          }
          if (!matched) {
            unpacked.relocation[key] = value;
          }
        });

        if (jobData.load && jobData.unload && !unpacked.relocation.routeAddressKey) {
          unpacked.relocation.routeAddressKey = buildRouteCacheKey(jobData.load, jobData.unload);
        }

        prefixes.forEach((p) => {
          if (Object.keys(unpacked[p]).length > 0) {
            methods.setValue(p, unpacked[p]);
          }
        });
        methods.setValue('estimateData', jobData.relocation);
      }
      methods.setValue('signWithCustomer', jobData.signWithCustomer);
      methods.setValue('sendImmediately', jobData.sendImmediately);
    } catch (err: any) {
      console.error('Error fetching job in valuation:', err);
      notifyError(err?.response?.data?.message || 'Failed to fetch job details');
    } finally {
      setLoading(false);
    }
  };

  const handleCustomer = async () => {
    setLoading(true);
    try {
      const response = await axios.post(`${apiPath}/customer/customerdetial`, { id: OpenId });
      const customer = response.data?.customer;
      if (customer) {
        methods.setValue('customer', customer);
        if (isCustomerInactive(customer)) {
          notifyError(
            'This customer is archived/inactive. Valuations cannot be started for inactive customers.',
          );
        }
        const headAddress = Array.isArray(customer.address)
          ? customer.address.find((addr: any) => addr.addressType === 'head') || customer.address[0]
          : null;

        if (headAddress) {
          methods.setValue('load.postcode', headAddress.postcode || '');
          methods.setValue('load.houseNumber', headAddress.houseNumber || '');
          methods.setValue('load.street', headAddress.street || '');
          methods.setValue('load.addition', headAddress.addition || '');
          methods.setValue('load.city', headAddress.city || '');
          methods.setValue('load.country', headAddress.country || '');
          methods.setValue('load.typeOfProperty', headAddress.typeOfProperty || '');
          methods.setValue('load.floor', headAddress.floor || '');
        }
      }
    } catch (err: any) {
      console.error('Error fetching customer for valuation:', err);
      notifyError(err?.response?.data?.message || 'Failed to fetch customer details');
    } finally {
      setLoading(false);
    }
  };

  const handleNotes = async () => {
    try {
      const response = await axios.get(
        `${apiPath}/api/notesListByJobId?jobId=${OpenId}`,
      );
      const notes = response.data.notesListByJobId;

      methods.setValue('notes', notes || null);
    } catch (error) {
      console.error('Error fetching notes:', error);
    }
  };

  useEffect(() => {
    if (OpenId && OpenType === 'customer') {
      handleCustomer();
    } else if (OpenId && OpenType !== 'customer') {
      handleJob();
      handleNotes();
    }
  }, [OpenId, OpenType]);

  const sanitizeEstimateData = (data: Record<string, any>) => {
    if (!data || typeof data !== 'object') return {};
    const sanitized = Object.fromEntries(
      Object.entries(data).map(([key, value]) => [
        key,
        typeof value === 'number' && isNaN(value) ? 0 : value,
      ]),
    );

    // EXEC-14 & UM3-132: Preserve user entered custom hours, rates and crew counts
    const isServiceActive = (typeName: string) => {
      // 1. Never drop or zero-out explicitly entered positive custom hours, price or crew
      const hasCustomData =
        Number(data[`${typeName}_requiredHours`]) > 0 ||
        Number(data[`${typeName}_appliedPrice`]) > 0 ||
        Number(data[`${typeName}_requiredPackers`]) > 0 ||
        Number(data[`${typeName}_requiredHandyman`]) > 0 ||
        Number(data[`${typeName}_quantity`]) > 0 ||
        Number(data[`${typeName}_storageVolume`]) > 0;

      if (hasCustomData) return true;

      // 2. Fall back to selectedServices if configured
      if (!Array.isArray(selectedServices) || selectedServices.length === 0) return false;
      return selectedServices.some(
        (s: any) => {
          if (!s) return false;
          if (typeof s === 'string') return s.toLowerCase() === typeName.toLowerCase();
          const sType = s?.serviceTypeName || s?.serviceName || s?.name || s?.type || '';
          return sType.toLowerCase() === typeName.toLowerCase() || String(s._id || s.id || '').toLowerCase() === typeName.toLowerCase();
        }
      );
    };

    if (!isServiceActive('unpacking')) {
      sanitized.unpacking_requiredHours = 0;
      sanitized.unpacking_appliedPrice = 0;
      sanitized.unpacking_requiredPackers = 0;
    }
    if (!isServiceActive('packing')) {
      sanitized.packing_requiredHours = 0;
      sanitized.packing_appliedPrice = 0;
      sanitized.packing_requiredPackers = 0;
    }
    if (!isServiceActive('assembling')) {
      sanitized.assembling_requiredHours = 0;
      sanitized.assembling_appliedPrice = 0;
      sanitized.assembling_requiredHandyman = 0;
    }
    if (!isServiceActive('disassembling')) {
      sanitized.disassembling_requiredHours = 0;
      sanitized.disassembling_appliedPrice = 0;
      sanitized.disassembling_requiredHandyman = 0;
    }
    if (!isServiceActive('movingLift')) {
      sanitized.movingLift_quantity = 0;
      sanitized.movingLift_price = 0;
    }
    if (!isServiceActive('storage')) {
      sanitized.storage_storageVolume = 0;
      sanitized.storage_appliedPrice = 0;
      sanitized.storage_additionCharges = 0;
    }
    if (!isServiceActive('insurance')) {
      sanitized.insurance_quantity = 0;
      sanitized.insurance_price = 0;
    }
    if (!isServiceActive('certificate')) {
      sanitized.certificate_quantity = 0;
      sanitized.certificate_price = 0;
    }

    return sanitized;
  };
  const postData = async (data: any) => {
    setLoading(true);
    const idempotencyStorageKey = `valuation_idem_${draftKey}`;
    let idemKey = sessionStorage.getItem(idempotencyStorageKey);
    if (!idemKey) {
      idemKey =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `val-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem(idempotencyStorageKey, idemKey);
    }
    try {
      const response = await axios.post(`${apiPath}/api/valuation`, {
        ...data,
        idempotencyKey: idemKey,
      });

      if (response.status === 200) {
        notify('Valuation Success');
        clearIntakeDraft(draftKey);
        sessionStorage.removeItem(idempotencyStorageKey);
        const targetJobId = (OpenType !== 'customer' && OpenId) || response.data?.job?._id || data?.jobId;
        if (targetJobId && targetJobId !== 'new') {
          navigate(`/jobs/${targetJobId}`);
        } else {
          navigate('/jobs');
        }
        if (data.sendImmediately) {
          SendInvoice({
            ...response.data?.finance,
            email: data?.customer?.email,
          });
        }
      }
    } catch (error: any) {
      const errMsg =
        error?.response?.data?.message ||
        error?.response?.data?.error ||
        error?.message ||
        'Failed to submit valuation. Please try again.';
      notifyError(errMsg);
      console.error('Error submitting valuation:', errMsg);
    } finally {
      setLoading(false);
    }
  };
  const onSubmit = (data: any) => {
    if (data.pricingJobError) {
      notifyError(data.pricingJobError);
      return;
    }
    if (Boolean(data?.offer?.manualOverride) && !String(data?.offer?.overrideReason || '').trim()) {
      notifyError('Per-job manual override requires an explanation/reason.');
      return;
    }
    const missingLineReasonIdx = (data?.offer?.items || []).findIndex(
      (it: any) => Boolean(it?.manualOverride) && !String(it?.manualReason || '').trim()
    );
    if (missingLineReasonIdx !== -1) {
      notifyError(`Line ${missingLineReasonIdx + 1}: Manual override requires an explanation/reason.`);
      return;
    }

    const filteredData = selectedRoom.map(({ _id, ...item }: any) => ({
      ...item,
      roomId: _id,
      furnitureType: item.furnitureType.filter(
        (furniture: any) => furniture.quantity > 0,
      ),
    }));

    const formattedMaterials = data.materials
      .filter((material: any) => material.quantity > 0) // Filter materials with quantity > 0
      .map((material: any) => ({
        material: material._id, // Only include the _id of the material
        quantity: material.quantity,
        cubicMeter: material.cubicMeter,
        name: material.name,
      }));

    const syncedPricingJob = data.pricingJob
      ? {
          ...data.pricingJob,
          ...(data.venster ? { venster: data.venster } : {}),
          ...(data.overnachten ? { overnachten: data.overnachten } : {}),
        }
      : undefined;

    postData({
      notes: data.notes,
      jobId: OpenId,
      package: data.package,
      load: data.load,
      unload: data.unload,
      materials: formattedMaterials,
      customer: data.customer,
      rooms: filteredData,
      offer: data.offer,
      relocation: sanitizeEstimateData(data.estimateData),
      knownAddress: data.knownAddress,
      signWithCustomer: data.signWithCustomer,
      sendImmediately: data.sendImmediately,
      venster: data.venster,
      overnachten: data.overnachten,
      ...(syncedPricingJob ? { pricingJob: syncedPricingJob } : {}),
      services: (Array.isArray(selectedServices) ? selectedServices : [])
        .map((service: any) => (typeof service === 'object' && service !== null ? (service._id || service.id) : service))
        .filter(Boolean),
    });
  };

  const SendInvoice = async (data: any) => {
    let activityData = {
      type: 'offer',
      title: `Quotation has been sending on ${data.email}`,
      offer: data._id,
      reference: 'admin',
      status: 'success',
    };
    await axios.post(`${apiPath}/api/activities`, activityData);
    try {
      const response = await axios.post(`${apiPath}/finance/send`, {
        Id: data._id,
        emailTemplateId: settings?.emailTemplates?.quote || settings?.emailTemplates?.quoteReminders,
      });
      if (response.status === 200) {
        let activityData = {
          type: 'offer',
          title: `Quotation has been send successfully on ${data.email}`,
          offer: data._id,
          reference: 'admin',
          status: 'success',
          email: response.data,
        };
        await axios.post(`${apiPath}/api/activities`, activityData);
      }
      notify('Quotation send successfully');
    } catch (error: any) {
      console.error('Error fetching invoice data:', error);
      notifyError(error.message);
      let activityData = {
        type: 'offer',
        title: `Error in Quotation sending on ${data.email}`,
        offer: data._id,
        reference: 'admin',
        status: 'error',
        description: error.message,
      };
      await axios.post(`${apiPath}/api/activities`, activityData);
    }
  };

  const fetchFunction = async (setItem: any, path: string) => {
    setLoading(true);
    try {
      const token = localStorage.getItem('token');
      const headers = token ? { Authorization: `Bearer ${token}` } : {};
      const response = await axios.get(`${apiPath}/api/${path}`, { headers });
      setItem(response.data);
    } catch (err: any) {
      console.warn(`Error fetching ${path}:`, err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFunction(setServices, 'services');
    fetchFunction(setRooms, 'room');

    const token = localStorage.getItem('token');
    const authHeaders = token ? { Authorization: `Bearer ${token}` } : {};

    axios
      .get(`${apiPath}/api/sale_group?type=country`, { headers: authHeaders })
      .then((response) => {
        const effective = getEffectiveCountries(response?.data);
        setCountries(effective);
      })
      .catch((error: any) => {
        console.warn('Could not fetch server countries catalogue, using default reference data:', error?.message);
        setCountries(DEFAULT_COUNTRIES);
      });

    axios
      .get(`${apiPath}/api/sale_group?type=property`, { headers: authHeaders })
      .then((response) => {
        const effective = getEffectivePropertyTypes(response?.data);
        setProperty(effective);
      })
      .catch((error: any) => {
        console.warn('Could not fetch server properties catalogue, using default reference data:', error?.message);
        setProperty(DEFAULT_PROPERTY_TYPES);
      });
  }, []);

  return (
    <>
      <OfflineBanner />
      {pendingDraft && (
        <div className="bg-slate-900 text-white px-6 py-3 flex flex-wrap items-center justify-between shadow-2xl z-50 sticky top-0 border-b border-indigo-500">
          <div className="flex items-center gap-3">
            <span className="text-2xl">📋</span>
            <div>
              <p className="font-semibold text-sm text-indigo-300">
                Unsaved Intake Draft Found
              </p>
              <p className="text-xs text-slate-300">
                Last saved {formatDraftTime(pendingDraft.lastSavedAt)} at Step {pendingDraft.activeStep + 1} ({steps[pendingDraft.activeStep]?.label || 'Details'}). Would you like to resume?
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 mt-2 sm:mt-0">
            <button
              type="button"
              id="resume-draft-btn"
              onClick={handleRestoreDraft}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs rounded shadow transition-colors cursor-pointer"
            >
              Resume Draft
            </button>
            <button
              type="button"
              id="discard-draft-btn"
              onClick={handleDiscardDraft}
              className="px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs rounded transition-colors cursor-pointer"
            >
              Discard
            </button>
          </div>
        </div>
      )}
      {loading && <Loader />}
      <FormProvider {...methods}>
        <div className="relative">
          <LocalizationProvider dateAdapter={AdapterDateFns}>
            <div
              className="bg-white flex flex-col overflow-hidden"
              style={{ height: '100dvh' }}
            >
              <div className="shrink-0 flex justify-between items-center bg-white shadow z-10 px-4 py-3 sm:p-4">
                <button
                  type="button"
                  onClick={async () => {
                    const ok = await confirmAction({
                      title: 'Leave Valuation',
                      message: 'Are you sure you want to go back? Unsaved progress may be lost.',
                      confirmText: 'Go Back',
                    });
                    if (ok) {
                      navigate('/');
                    }
                  }}
                  className="text-sm sm:text-lg font-bold flex items-center gap-1.5 sm:gap-2 cursor-pointer shrink-0"
                >
                  <KeyboardBackspaceIcon
                    className="hover:bg-blue-500 hover:text-white p-1 bg-gray"
                    style={{
                      fontSize: '36px',
                      borderRadius: '50%',
                      marginRight: '2px',
                    }}
                  />{' '}
                  Home
                </button>

                <div className="min-w-0 px-2">
                  <h5 className="text-xs sm:text-sm font-semibold text-center truncate">
                    {steps[activeStep].heading}
                  </h5>
                  <h1 className="text-lg sm:text-2xl font-semibold text-center text-blue truncate">
                    {steps[activeStep].label}
                  </h1>
                </div>
                <div className="w-10 sm:w-20 shrink-0"></div>
              </div>
              <form onSubmit={methods.handleSubmit(onSubmit)} className="flex-1 min-h-0 flex flex-col">
                <div className="flex-1 min-h-0 overflow-y-auto bg-gray">
                  {customerIsInactive && (
                    <div className="mx-6 mt-4 p-4 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-medium flex items-center justify-between gap-3">
                      <span>
                        <strong>Archived / Inactive Customer:</strong> This customer is{' '}
                        {watchedCustomerForBanner?.gdprAnonymised
                          ? 'GDPR anonymised'
                          : watchedCustomerForBanner?.isDeleted
                          ? 'deleted'
                          : watchedCustomerForBanner?.status || 'Inactive'}
                        . Valuations cannot be started or continued for inactive customers.
                      </span>
                    </div>
                  )}
                  {activeStep === 0 && (
                    <CustomerForm
                      type="customer"
                      preserveLoadAddress={Boolean(OpenId && OpenType !== 'customer')}
                      customerid={
                        OpenType === 'customer'
                          ? OpenId
                          : (methods.watch('customer')?._id || methods.watch('customer._id'))
                      }
                    />
                  )}
                  {activeStep === 1 && (
                    <AddressFrom
                      countries={countries}
                      type="load"
                      property={property}
                    />
                  )}
                  {activeStep === 2 && (
                    <AddressFrom
                      countries={countries}
                      type="unload"
                      property={property}
                    />
                  )}
                  {activeStep === 3 && (
                    <AddressVerification watch={methods.watch} type="load" />
                  )}
                  {activeStep === 4 && (
                    <ServiceSelector
                      services={services && services}
                      setItem={setSelectedServices}
                      item={selectedServices}
                    />
                  )}
                  {activeStep === 5 && (
                    <ServiceSelector
                      services={rooms}
                      setItem={setSelectedRoom}
                      item={selectedRoom}
                    />
                  )}
                  {activeStep === 6 && (
                    <SelectedRooms
                      rooms={rooms}
                      services={selectedServices}
                      handleBack={handleBack}
                      selectedRoom={selectedRoom}
                      setSelectedRoom={setSelectedRoom}
                    />
                  )}
                  {activeStep === 7 && (
                    <MaterialNeeds useFieldArray={useFieldArray} />
                  )}

                  {activeStep === 8 && (
                    <AddressVerification
                      watch={methods.watch}
                      type="customer"
                    />
                  )}
                  {activeStep === 9 && <NotesForm type="notes" />}
                  {/* {activeStep === 10 && (
                    <AddressVerification watch={methods.watch} type="load" />
                  )} */}
                  {activeStep === 10 && (
                    <PriceAgree
                      setPackageData={setPackageData}
                      setAppendedItems={setAppendedItems}
                    />
                  )}
                  {activeStep === 11 && (
                    <PriceCalculation
                      rooms={selectedRoom}
                      selectedServices={selectedServices}
                      data={methods.watch()}
                      packageData={packageData}
                    />
                  )}
                  {activeStep === 12 && (
                    <ValuationOffer
                      packageData={packageData}
                      setAppendedItems={setAppendedItems}
                      appendedItemsRef={appendedItemsRef}
                      rooms={selectedRoom}
                      selectedServices={selectedServices}
                    />
                  )}
                  {activeStep === 13 && <FinalStep />}
                </div>
                <div className="shrink-0 py-2.5 px-4 sm:px-6 bg-white border-t border-slate-200 z-10">
                  <div className="flex items-center justify-between gap-2">
                    <Button
                      variant="outlined"
                      disabled={activeStep === 0}
                      onClick={handleBack}
                      size="medium"
                    >
                      Back
                    </Button>
                    <div
                      className="flex justify-center gap-1 sm:gap-2"
                      style={{ alignItems: 'center' }}
                    >
                      {steps.map((_, index) => (
                        <div
                          key={index}
                          onClick={() =>
                            index <= activeStep && setActiveStep(index)
                          }
                          className={`w-1 h-3 rounded-full cursor-pointer transition-colors ${index === activeStep ? 'bg-danger' : 'bg-primary'
                            }`}
                        ></div>
                      ))}
                    </div>
                    <Button
                      variant="contained"
                      color="primary"
                      type="button"
                      size="large"
                      onClick={
                        activeStep === steps.length - 1
                          ? methods.handleSubmit(onSubmit)
                          : handleNext
                      }
                    >
                      {activeStep === steps.length - 1 ? 'Submit' : 'Next'}
                    </Button>
                  </div>
                </div>
              </form>
            </div>
          </LocalizationProvider>
        </div>
      </FormProvider>
    </>
  );
};

export default ValuationPage;
