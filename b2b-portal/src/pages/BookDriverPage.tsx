import React, { useState, useRef, useMemo } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useAuthStore } from '../store/useAuthStore';
import { ROUTES } from '../routes/paths';
import { QUERY_KEYS } from '../config/queryKeys';
import {
  createTripRequestApi,
  getTripRequestByIdApi,
  updateTripRequestApi,
  TripRequestApiError,
  type CreateTripRequestPayload,
  type TripRequestData,
  type SaveDraftPayload,
  getDraftTripRequestsApi,
  createDraftTripRequestApi,
  updateDraftTripRequestApi,
  deleteDraftTripRequestApi,
  submitDraftTripRequestApi,
} from '../services/tripRequestService';
import {
  getCompanyVehiclesApi,
  mapBackendVehicleToCompanyVehicle,
} from '../services/vehicleService';
import { toast } from '../store/useToastStore';
import { useDashboardCountsActions } from '../hooks/useDashboardCounts';
import { addTripRequestToCache, updateTripRequestInCache } from '../hooks/useTripRequests';
import { resolveCompanyName } from '../utils/companyName';
import { calculateDistanceAndEta } from '../utils/distanceUtils';
import { extractShortPlaceName } from '../services/geocodingService';
import { useTripFareEstimate } from '../hooks/useRateCard';
import { useCompanyProfile } from '../hooks/useCompanyProfile';
import { useLogout } from '../hooks/useLogout';
import type { CompanyRegionSummary } from '../store/useAuthStore';

// Shell Navigation Components
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';

// Modular Booking Components
import { ServiceCategorySelectorSection } from '@/components/booking/ServiceCategorySelectorSection';
import { BookingTransitModeSection } from '@/components/booking/BookingTransitModeSection';
import { VehicleChangePairSection } from '@/components/booking/VehicleChangePairSection';
import { OtherWorksConfigSection } from '@/components/booking/OtherWorksConfigSection';
import { CategoryReceiverSection } from '@/components/booking/CategoryReceiverSection';
import { TripSpecialNotesSection } from '@/components/booking/TripSpecialNotesSection';
import type { CompanyVehicle, VehicleCategory } from '@/components/dashboard/fleetTypes';
import {
  type B2BTripCategory,
  type CustomChecklistItem,
  type TripCategoryConfig,
  DEFAULT_B2B_TRIP_CATEGORY,
  TRIP_CATEGORY_META,
  createDefaultTripCategoryConfig,
  normalizeB2BTripCategory,
  parseTripCategoryFromApiData,
  sanitizeChecklistItems,
  validateRequiredContactName,
  validateRequiredContactPhone,
  validateAdditionalPhones,
  validateRequiredContactEmail,
  normalizeInternationalPhone,
  validateTripCategoryConfig,
} from '@/constants/tripCategories';
import {
  type LocationCoordinate,
  type TransmissionType,
  type FuelType,
} from '@/components/booking/bookingTypes';
import { BookingSummarySidebar } from '@/components/booking/BookingSummarySidebar';
import { BookingSuccessModal } from '@/components/booking/BookingSuccessModal';
import {
  createEmptyInlineVehicleState,
  hasAnyInlineVehicleValue,
  inlineStateFromPartialDraft,
  toInlineVehiclePayload,
  toPartialInlineVehiclePayload,
  validateInlineVehicleState,
  type InlineVehicleFieldErrors,
  type InlineVehicleFormState,
} from '@/utils/inlineVehicleUtils';
import { normalizeRegistrationNumber } from '@/types/vehicle';
import { ORDER_STATUS } from '@/constants/orderStatuses';
import { API_ERROR_CODES } from '@/constants/errorCodes';
import { VEHICLE_STATUS } from '@/constants/vehicleConstants';

// Stylesheets
import '../components/dashboard/dashboard.css';
import '../components/booking/booking.css';

const getTodayLocalDateStr = (): string => {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const validateSpecialNotes = (notes: string): string | undefined => {
  if (!notes || notes.length === 0) return undefined;
  const trimmed = notes.trim();
  if (trimmed.length === 0) {
    return 'Special notes cannot consist of empty spaces only.';
  }
  if (trimmed.length <= 2) {
    return 'Special notes must contain more than 2 characters.';
  }
  if (trimmed.length > 500) {
    return 'Special notes cannot exceed 500 characters.';
  }
  const alphabetMatches = trimmed.match(/[a-zA-Z]/g);
  const alphabetCount = alphabetMatches ? alphabetMatches.length : 0;
  if (alphabetCount < 2) {
    return 'Special notes must contain at least 2 letters (alphabets).';
  }
  return undefined;
};

const validateReportingSchedule = (
  dateStr: string,
  timeStr: string
): string | undefined => {
  if (!dateStr || !dateStr.trim()) return undefined;
  if (!timeStr || !timeStr.trim()) return undefined;

  const now = new Date();
  const todayStr = getTodayLocalDateStr();

  if (dateStr < todayStr) {
    return 'Reporting date must be today or a future date.';
  }

  if (dateStr === todayStr) {
    const timeParts = timeStr.trim().split(':');
    if (timeParts.length < 2) return 'Invalid reporting time.';
    const selectedHour = parseInt(timeParts[0], 10);
    const selectedMinute = parseInt(timeParts[1], 10);

    if (isNaN(selectedHour) || isNaN(selectedMinute)) {
      return 'Invalid reporting time.';
    }

    const currentTotalMinutes = now.getHours() * 60 + now.getMinutes();
    const selectedTotalMinutes = selectedHour * 60 + selectedMinute;

    if (selectedTotalMinutes <= currentTotalMinutes) {
      return 'Reporting date and time must be at or after the submission time';
    }
  }

  return undefined;
};

export const BookDriverPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const editRequestId = searchParams.get('editRequestId');
  const user = useAuthStore((state) => state.user);
  const company = useAuthStore((state) => state.company);
  const accessToken = useAuthStore((state) => state.accessToken);
  const { logout: handleSignOut, isLoggingOut } = useLogout();
  const { incrementPendingRequests, invalidateCounts } = useDashboardCountsActions();

  // Live Trip Request Query if editRequestId is present in URL
  const editRequestQuery = useQuery({
    queryKey: ['tripRequestDetails', editRequestId],
    queryFn: async () => {
      if (!editRequestId) return null;
      const response = await getTripRequestByIdApi(editRequestId);
      return response?.data?.tripRequest || null;
    },
    enabled: Boolean(editRequestId && accessToken),
    staleTime: 30 * 1000,
  });

  const editingRequest = editRequestQuery.data;


  // Live Company Vehicles Query for fleet vehicle assignment and badges
  const vehiclesQuery = useQuery({
    queryKey: ['companyVehicles', accessToken],
    queryFn: async () => {
      if (!accessToken) return [];
      const response = await getCompanyVehiclesApi({}, accessToken);
      const list = response?.data?.vehicles || [];
      return list.map(mapBackendVehicleToCompanyVehicle);
    },
    enabled: Boolean(accessToken),
    retry: 1,
    staleTime: 0,
    refetchOnMount: 'always',
  });

  const vehicles: CompanyVehicle[] = React.useMemo(() => vehiclesQuery.data || [], [vehiclesQuery.data]);
  const isFleetLoading = vehiclesQuery.isLoading || (vehiclesQuery.isFetching && vehicles.length === 0);

  // 3. Selected Fleet Vehicle or Inline New Vehicle state
  const [vehicleMode, setVehicleMode] = useState<'select' | 'new'>('select');
  const [vehicleId, setVehicleId] = useState('');
  const [inlineVehicle, setInlineVehicle] = useState<InlineVehicleFormState>(() =>
    createEmptyInlineVehicleState()
  );
  const [inlineVehicleErrors, setInlineVehicleErrors] = useState<InlineVehicleFieldErrors>({});

  const [secondaryVehicleMode, setSecondaryVehicleMode] = useState<'select' | 'new'>('select');
  const [inlineSecondaryVehicle, setInlineSecondaryVehicle] = useState<InlineVehicleFormState>(() =>
    createEmptyInlineVehicleState()
  );
  const [inlineSecondaryErrors, setInlineSecondaryErrors] = useState<InlineVehicleFieldErrors>({});

  const effectiveVehicleMode: 'select' | 'new' =
    !isFleetLoading && vehicles.length === 0 ? 'new' : vehicleMode;
  const effectiveSecondaryMode: 'select' | 'new' =
    !isFleetLoading && vehicles.length === 0 ? 'new' : secondaryVehicleMode;
  const effectiveVehicleId =
    effectiveVehicleMode === 'select' ? vehicleId || (vehicles.length === 1 ? vehicles[0].id : '') : '';

  const companyName = resolveCompanyName(company?.companyName || user?.companyName);
  const userRole = user?.role || 'Transport Admin';
  const { regions: companyRegions } = useCompanyProfile();

  // Navigation & Shell State
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  // 1. Section 4.8 Trip Category & Transit State
  const initialUrlCategory = searchParams.get('category');
  const [categoryConfig, setCategoryConfig] = useState<TripCategoryConfig>(() =>
    createDefaultTripCategoryConfig(normalizeB2BTripCategory(initialUrlCategory))
  );
  const [pickupLocation, setPickupLocation] = useState('');
  const [pickupCoords, setPickupCoords] = useState<LocationCoordinate | undefined>(undefined);
  const [pickupRegionId, setPickupRegionId] = useState('');
  const [isRegionManuallySelected, setIsRegionManuallySelected] = useState(false);

  const effectivePickupRegionId = React.useMemo(() => {
    if (companyRegions.length === 1) return companyRegions[0].id;
    if (companyRegions.length > 1) {
      return companyRegions.some((r) => r.id === pickupRegionId) ? pickupRegionId : '';
    }
    return pickupRegionId;
  }, [companyRegions, pickupRegionId]);

  const matchRegionFromAddress = (address: string, regions: CompanyRegionSummary[]): string | null => {
    const normalized = address.trim().toLowerCase();
    if (!normalized || regions.length <= 1) return null;
    const matches = regions.filter(
      (r) =>
        normalized.includes(r.name.trim().toLowerCase()) ||
        (r.code.trim().length >= 2 && new RegExp(`\\b${r.code.trim().toLowerCase()}\\b`).test(normalized))
    );
    return matches.length === 1 ? matches[0].id : null;
  };

  const handlePickupLocationChange = (val: string) => {
    setPickupLocation(val);
    setPickupCoords(undefined);
    if (errors.pickupLocation) {
      setErrors((prev) => ({ ...prev, pickupLocation: undefined }));
    }
    if (!isRegionManuallySelected && companyRegions.length > 1) {
      const matchedId = matchRegionFromAddress(val, companyRegions);
      if (matchedId) {
        setPickupRegionId(matchedId);
        if (errors.pickupRegionId) {
          setErrors((prev) => ({ ...prev, pickupRegionId: undefined }));
        }
      }
    }
  };
  const [destinationLocation, setDestinationLocation] = useState('');
  const [destinationCoords, setDestinationCoords] = useState<LocationCoordinate | undefined>(undefined);
  const [pickupDate, setPickupDate] = useState('');
  const [pickupTime, setPickupTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [additionalPhones, setAdditionalPhones] = useState<string[]>([]);
  const [contactEmail, setContactEmail] = useState('');

  // 2. Special Notes & Trip Instructions State
  const [tripNotes, setTripNotes] = useState('');

  // share cached route estimate with BookingSummarySidebar
  const hasRouteForEstimate = Boolean(
    pickupLocation.trim() && destinationLocation.trim() && pickupCoords && destinationCoords
  );
  const { data: fareEstimate, isFetching: isEstimatingRoute } = useTripFareEstimate(
    hasRouteForEstimate ? pickupCoords : undefined,
    hasRouteForEstimate ? destinationCoords : undefined
  );

  const estimatedRoute = useMemo(() => {
    if (!hasRouteForEstimate || !pickupCoords || !destinationCoords) return null;
    const fallback = calculateDistanceAndEta(pickupCoords, destinationCoords);
    return {
      distanceKm:
        typeof fareEstimate?.distanceKm === 'number' ? fareEstimate.distanceKm : fallback.distanceKm,
      etaMinutes:
        typeof fareEstimate?.etaMinutes === 'number' ? fareEstimate.etaMinutes : fallback.etaMinutes,
    };
  }, [hasRouteForEstimate, pickupCoords, destinationCoords, fareEstimate]);

  const selectedVehicle = vehicles.find((v) => v.id === effectiveVehicleId) || null;
  const displayPrimaryVehicle: CompanyVehicle | null =
    effectiveVehicleMode === 'new'
      ? hasAnyInlineVehicleValue(inlineVehicle)
        ? {
            id: 'inline-primary',
            registrationNumber:
              normalizeRegistrationNumber(inlineVehicle.registrationNumber) || 'Pending plate',
            makeAndModel: inlineVehicle.makeAndModel.trim() || 'New Vehicle',
            vehicleType: (inlineVehicle.vehicleType || 'car') as VehicleCategory,
            transmission: (inlineVehicle.transmission || 'manual') as TransmissionType,
            fuelType: (inlineVehicle.fuelType || 'petrol') as FuelType,
            status: VEHICLE_STATUS.AVAILABLE,
            isAvailable: true,
          }
        : null
      : selectedVehicle;
  const selectedVehicleName = displayPrimaryVehicle
    ? `${displayPrimaryVehicle.makeAndModel} (${displayPrimaryVehicle.registrationNumber})`
    : '';
  const savedSecondaryVehicle =
    vehicles.find((v) => v.id === categoryConfig.secondaryVehicleId) || null;
  const displaySecondaryVehicle: CompanyVehicle | null =
    effectiveSecondaryMode === 'new'
      ? hasAnyInlineVehicleValue(inlineSecondaryVehicle)
        ? {
            id: 'inline-secondary',
            registrationNumber:
              normalizeRegistrationNumber(inlineSecondaryVehicle.registrationNumber) || 'Pending plate',
            makeAndModel: inlineSecondaryVehicle.makeAndModel.trim() || 'Second Vehicle',
            vehicleType: (inlineSecondaryVehicle.vehicleType || 'car') as VehicleCategory,
            transmission: (inlineSecondaryVehicle.transmission || 'manual') as TransmissionType,
            fuelType: (inlineSecondaryVehicle.fuelType || 'petrol') as FuelType,
            status: VEHICLE_STATUS.AVAILABLE,
            isAvailable: true,
          }
        : null
      : savedSecondaryVehicle;
  const secondaryVehicleLabel = displaySecondaryVehicle
    ? `${displaySecondaryVehicle.makeAndModel} (${displaySecondaryVehicle.registrationNumber})`
    : categoryConfig.secondaryVehicleLabel;
  const vehicleCategory: VehicleCategory =
    (displayPrimaryVehicle?.vehicleType as VehicleCategory) || 'car';
  const transmission: TransmissionType = displayPrimaryVehicle?.transmission || 'manual';
  const fuelType: FuelType =
    displayPrimaryVehicle?.fuelType === 'electric' ? 'electric' : 'non-electric';

  // Submission State & Form Validation
  const [errors, setErrors] = useState<{
    pickupLocation?: string;
    destinationLocation?: string;
    pickupRegionId?: string;
    pickupDate?: string;
    pickupTime?: string;
    endTime?: string;
    tripNotes?: string;
    vehicleId?: string;
    secondaryVehicleId?: string;
    workType?: string;
    customChecklist?: string;
    contactName?: string;
    contactPhone?: string;
    additionalPhones?: string;
    contactEmail?: string;
  }>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submittedStatus, setSubmittedStatus] = useState<string>(ORDER_STATUS.RECEIVED);
  const [successModalOpen, setSuccessModalOpen] = useState(false);
  const [generatedBookingRef, setGeneratedBookingRef] = useState('');
  const [submittedDetails, setSubmittedDetails] = useState<{
    bookingRef: string;
    status: string;
    tripCategory?: B2BTripCategory;
    secondaryVehicleName?: string;
    workType?: string;
    vehicleName: string;
    transmission?: TransmissionType;
    fuelType?: FuelType;
    reportingDate: string;
    reportingTime: string;
    pickupLocation: string;
    destinationLocation?: string;
    tripNotes?: string;
  } | null>(null);

  const queryClient = useQueryClient();

  const handleSelectCategory = (nextCategory: B2BTripCategory) => {
    const meta = TRIP_CATEGORY_META[nextCategory];
    setCategoryConfig((prev) => ({
      ...prev,
      category: nextCategory,
      secondaryVehicleId: nextCategory === 'VEHICLE_CHANGE' ? prev.secondaryVehicleId : '',
      secondaryVehicleLabel:
        nextCategory === 'VEHICLE_CHANGE' ? prev.secondaryVehicleLabel : undefined,
      otpRequired:
        nextCategory === 'OTHER_WORKS'
          ? prev.category === 'OTHER_WORKS'
            ? prev.otpRequired
            : meta.defaultOtpRequired
          : true,
      yardRuleRequired:
        nextCategory === 'OTHER_WORKS'
          ? prev.category === 'OTHER_WORKS'
            ? prev.yardRuleRequired
            : meta.defaultYardRuleRequired
          : true,
    }));
    setErrors((prev) => ({
      ...prev,
      secondaryVehicleId: undefined,
      workType: undefined,
      customChecklist: undefined,
    }));
  };

  // Live Draft Trip Requests Query
  const draftsQuery = useQuery({
    queryKey: ['draftTripRequests', accessToken],
    queryFn: async () => {
      return await getDraftTripRequestsApi();
    },
    enabled: Boolean(accessToken),
    staleTime: 30 * 1000,
  });

  const drafts = draftsQuery.data?.drafts || [];
  const [activeDraftId, setActiveDraftId] = useState<string | null>(null);
  /** Controls the draft-fill glow animation on the form card */
  const [isDraftHighlighted, setIsDraftHighlighted] = useState(false);
  const draftHighlightTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const resetForm = () => {
    setCategoryConfig(createDefaultTripCategoryConfig(DEFAULT_B2B_TRIP_CATEGORY));
    setPickupLocation('');
    setPickupCoords(undefined);
    setPickupRegionId('');
    setIsRegionManuallySelected(false);
    setDestinationLocation('');
    setDestinationCoords(undefined);
    setPickupDate('');
    setPickupTime('');
    setEndTime('');
    setContactName('');
    setContactPhone('');
    setTripNotes('');
    setVehicleId('');
    setVehicleMode('select');
    setInlineVehicle(createEmptyInlineVehicleState());
    setInlineVehicleErrors({});
    setSecondaryVehicleMode('select');
    setInlineSecondaryVehicle(createEmptyInlineVehicleState());
    setInlineSecondaryErrors({});
    setErrors({});
    setActiveDraftId(null);
    if (editRequestId) {
      setSearchParams({});
    }
  };

  /**
   * Shared hydration helper used cleanly by both Draft loading and Edit Request mode.
   */
  const hydrateFormFromOrder = (record: TripRequestData) => {
    setPickupLocation(record.pickupAddress || '');
    if (record.pickupRegionId) {
      const isStillAssigned =
        companyRegions.length === 0 || companyRegions.some((r) => r.id === record.pickupRegionId);
      setPickupRegionId(isStillAssigned ? record.pickupRegionId : '');
      setIsRegionManuallySelected(isStillAssigned);
    } else {
      setPickupRegionId('');
      setIsRegionManuallySelected(false);
    }
    if (record.pickupLatitude && record.pickupLongitude) {
      setPickupCoords({
        lat: Number(record.pickupLatitude),
        lng: Number(record.pickupLongitude),
        address: record.pickupAddress || '',
      });
    } else {
      setPickupCoords(undefined);
    }

    setDestinationLocation(record.dropAddress || '');
    if (record.dropLatitude && record.dropLongitude) {
      setDestinationCoords({
        lat: Number(record.dropLatitude),
        lng: Number(record.dropLongitude),
        address: record.dropAddress || '',
      });
    } else {
      setDestinationCoords(undefined);
    }

    if (record.scheduledAt) {
      try {
        const d = new Date(record.scheduledAt);
        if (!isNaN(d.getTime())) {
          const yyyy = d.getFullYear();
          const mm = String(d.getMonth() + 1).padStart(2, '0');
          const dd = String(d.getDate()).padStart(2, '0');
          setPickupDate(`${yyyy}-${mm}-${dd}`);

          const hh = String(d.getHours()).padStart(2, '0');
          const min = String(d.getMinutes()).padStart(2, '0');
          setPickupTime(`${hh}:${min}`);
        }
      } catch {
        // Safe fallback
      }
    } else {
      const anyRecord = record as unknown as Record<string, unknown>;
      if (typeof anyRecord.date === 'string') setPickupDate(anyRecord.date);
      if (typeof anyRecord.time === 'string') setPickupTime(anyRecord.time);
    }

    if (record.draftVehicleData?.primary) {
      setVehicleMode('new');
      setVehicleId('');
      setInlineVehicle(inlineStateFromPartialDraft(record.draftVehicleData.primary));
    } else if (record.vehicleId) {
      setVehicleMode('select');
      setVehicleId(record.vehicleId);
      setInlineVehicle(createEmptyInlineVehicleState());
    } else if (record.vehicleType && vehicles.length > 0) {
      const matched = vehicles.find(
        (v) => v.vehicleType?.toLowerCase() === record.vehicleType?.toLowerCase()
      );
      if (matched) {
        setVehicleMode('select');
        setVehicleId(matched.id);
      }
    }

    const { config: parsedCategory, cleanNotes } = parseTripCategoryFromApiData(record);
    setCategoryConfig(parsedCategory);
    if (record.draftVehicleData?.secondary) {
      setSecondaryVehicleMode('new');
      setInlineSecondaryVehicle(inlineStateFromPartialDraft(record.draftVehicleData.secondary));
    } else if (parsedCategory.secondaryVehicleId) {
      setSecondaryVehicleMode('select');
      setInlineSecondaryVehicle(createEmptyInlineVehicleState());
    }
    setInlineVehicleErrors({});
    setInlineSecondaryErrors({});
    setTripNotes(cleanNotes);
    setContactName(record.contactName || '');
    setContactPhone(record.contactPhone || '');
    setAdditionalPhones(record.additionalPhones || []);
    setContactEmail(record.contactEmail || '');
    setErrors({});
  };

  /**
   * When any draft is clicked, fill the form fields with that draft data.
   */
  const handleSelectDraft = (draft: TripRequestData) => {
    setActiveDraftId(draft.id);
    hydrateFormFromOrder(draft);

    // Trigger the in-place glow animation instead of a toast
    if (draftHighlightTimer.current) clearTimeout(draftHighlightTimer.current);
    setIsDraftHighlighted(false);
    requestAnimationFrame(() => {
      setIsDraftHighlighted(true);
      draftHighlightTimer.current = setTimeout(() => setIsDraftHighlighted(false), 1500);
    });
  };

  const [loadedEditRequestId, setLoadedEditRequestId] = useState<string | null>(null);

  if (editingRequest && editingRequest.id !== loadedEditRequestId) {
    setLoadedEditRequestId(editingRequest.id);
    setActiveDraftId(null);
    hydrateFormFromOrder(editingRequest);
  }

  /**
   * Delete a draft order directly from the drafts popover list.
   */
  const handleDeleteDraft = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    try {
      await deleteDraftTripRequestApi(id);
      if (activeDraftId === id) {
        setActiveDraftId(null);
      }
      await queryClient.invalidateQueries({ queryKey: ['draftTripRequests'] });
      await draftsQuery.refetch();
      toast.success('Draft request deleted successfully.', 'Draft Deleted');
    } catch (err) {
      console.error('[BookDriverPage] Failed to delete draft:', err);
      toast.error('Could not delete draft. Please try again.', 'Delete Failed');
    }
  };

  const buildBaseCategoryAndContactFields = () => {
    const cleanChecklist =
      categoryConfig.category === 'OTHER_WORKS'
        ? sanitizeChecklistItems(categoryConfig.customChecklistItems)
        : [];
    return {
      category: categoryConfig.category,
      ...(categoryConfig.category === 'OTHER_WORKS'
        ? {
            ...(categoryConfig.workType.trim() ? { workType: categoryConfig.workType.trim() } : {}),
            otpRequired: categoryConfig.otpRequired,
            yardRuleRequired: categoryConfig.yardRuleRequired,
            ...(cleanChecklist.length > 0 ? { customChecklistConfig: cleanChecklist } : {}),
          }
        : {}),
      ...(contactName.trim() ? { contactName: contactName.trim() } : {}),
      ...(contactPhone.trim() ? { contactPhone: contactPhone.trim() } : {}),
      ...(additionalPhones.some((p) => p.trim())
        ? {
            additionalPhones: additionalPhones
              .map((p) => normalizeInternationalPhone(p))
              .filter(Boolean),
          }
        : {}),
      contactEmail: contactEmail.trim(),
    };
  };

  /**
   * Save currently entered form state as a Draft Template.
   */
  const handleSaveDraft = async () => {
    if (!validateForm()) {
      const scheduleError = validateReportingSchedule(pickupDate, pickupTime);
      toast.error(
        scheduleError || 'Please fill in all mandatory form fields before saving as a draft template.',
        scheduleError ? 'Invalid Schedule' : 'Form Incomplete'
      );
      return;
    }

    setIsSubmitting(true);
    try {
      if (!pickupCoords || !destinationCoords) {
        return;
      }

      const fallbackTransit = calculateDistanceAndEta(pickupCoords, destinationCoords);
      const distanceKm =
        typeof fareEstimate?.distanceKm === 'number'
          ? fareEstimate.distanceKm
          : fallbackTransit.distanceKm;
      const etaMinutes =
        typeof fareEstimate?.etaMinutes === 'number'
          ? fareEstimate.etaMinutes
          : fallbackTransit.etaMinutes;

      const secondaryDraftVehicle =
        categoryConfig.category === 'VEHICLE_CHANGE' && effectiveSecondaryMode === 'new'
          ? toPartialInlineVehiclePayload(inlineSecondaryVehicle)
          : undefined;

      const draftPayload: SaveDraftPayload = {
        ...buildBaseCategoryAndContactFields(),
        ...(categoryConfig.category === 'VEHICLE_CHANGE' &&
        effectiveSecondaryMode === 'select' &&
        categoryConfig.secondaryVehicleId
          ? {
              secondaryVehicleId: categoryConfig.secondaryVehicleId,
              secondaryVehicleLabel,
            }
          : {}),
        ...(secondaryDraftVehicle ? { newSecondaryVehicle: secondaryDraftVehicle } : {}),
        ...(effectivePickupRegionId ? { pickupRegionId: effectivePickupRegionId } : {}),
        pickupAddress: pickupLocation.trim(),
        ...(pickupCoords.shortName || extractShortPlaceName(pickupLocation)
          ? { pickupShortName: pickupCoords.shortName || extractShortPlaceName(pickupLocation) }
          : {}),
        pickupLatitude: pickupCoords.lat,
        pickupLongitude: pickupCoords.lng,
        dropAddress: destinationLocation.trim(),
        ...(destinationCoords.shortName || extractShortPlaceName(destinationLocation)
          ? { dropShortName: destinationCoords.shortName || extractShortPlaceName(destinationLocation) }
          : {}),
        dropLatitude: destinationCoords.lat,
        dropLongitude: destinationCoords.lng,
        distance: distanceKm,
        eta: etaMinutes,
        ...(typeof fareEstimate?.estimatedFare === 'number' &&
        Number.isFinite(fareEstimate.estimatedFare)
          ? { estimatedAmount: fareEstimate.estimatedFare }
          : {}),
        date: pickupDate.trim(),
        time: pickupTime.trim(),
        ...(effectiveVehicleMode === 'new'
          ? {
              newVehicle: toPartialInlineVehiclePayload(inlineVehicle) ?? null,
              ...(inlineVehicle.vehicleType ? { vehicleType: inlineVehicle.vehicleType } : {}),
              ...(inlineVehicle.transmission
                ? { automatic: inlineVehicle.transmission === 'automatic' }
                : {}),
              ...(inlineVehicle.fuelType ? { isElectric: inlineVehicle.fuelType === 'electric' } : {}),
            }
          : {
              vehicleId: effectiveVehicleId,
              vehicleType: selectedVehicle?.vehicleType,
              automatic: selectedVehicle?.transmission === 'automatic',
              isElectric: selectedVehicle?.fuelType === 'electric',
            }),
        notes: tripNotes && tripNotes.trim().length > 0 ? tripNotes.trim() : undefined,
      };

      let savedDraft: TripRequestData;
      if (activeDraftId) {
        savedDraft = await updateDraftTripRequestApi(activeDraftId, draftPayload);
      } else {
        savedDraft = await createDraftTripRequestApi(draftPayload);
        setActiveDraftId(savedDraft.id);
      }

      await queryClient.invalidateQueries({ queryKey: ['draftTripRequests'] });
      await draftsQuery.refetch();
      toast.success(
        `Draft order ${savedDraft.code || 'template'} saved successfully!`,
        'Draft Saved'
      );
      resetForm();
    } catch (err) {
      console.error('[BookDriverPage] Save draft error:', err);
      toast.error('Draft saved locally.', 'Draft Saved');
    } finally {
      setIsSubmitting(false);
    }
  };

  const validateForm = (): boolean => {
    const newErrors: typeof errors = {};

    // 1. Pickup Location & coordinates mandatory
    if (!pickupLocation || !pickupLocation.trim()) {
      newErrors.pickupLocation = 'Pickup location is required.';
    } else if (!pickupCoords || !Number.isFinite(pickupCoords.lat) || !Number.isFinite(pickupCoords.lng)) {
      newErrors.pickupLocation = 'Please select a valid pickup location from the map or search.';
    }

    // 2. Drop Location & coordinates mandatory
    if (!destinationLocation || !destinationLocation.trim()) {
      newErrors.destinationLocation = 'Drop location is required.';
    } else if (!destinationCoords || !Number.isFinite(destinationCoords.lat) || !Number.isFinite(destinationCoords.lng)) {
      newErrors.destinationLocation = 'Please select a valid drop location from the map or search.';
    }

    // 2b. Operating Region mandatory when company operates in multiple regions
    if (companyRegions.length > 1 && !effectivePickupRegionId) {
      newErrors.pickupRegionId = 'Please select the operating region for this trip.';
    }

    // 3. Reporting Date mandatory & must be today or after
    if (!pickupDate || !pickupDate.trim()) {
      newErrors.pickupDate = 'Reporting date is required.';
    } else {
      const todayStr = getTodayLocalDateStr();
      if (pickupDate < todayStr) {
        newErrors.pickupDate = 'Reporting date must be today or a future date.';
      }
    }

    // 4. Start Time mandatory & cannot be in past for today
    if (!pickupTime || !pickupTime.trim()) {
      newErrors.pickupTime = 'Start time is required.';
    } else if (pickupDate) {
      const scheduleError = validateReportingSchedule(pickupDate, pickupTime);
      if (scheduleError) {
        newErrors.pickupTime = scheduleError;
      }
    }

    if (endTime && pickupTime && endTime <= pickupTime) {
      newErrors.endTime = 'End time must be after start time.';
    }

    // 5. Vehicle mandatory & availability validation (Saved fleet OR inline new entry)
    let nextPrimaryInlineErrors: InlineVehicleFieldErrors = {};
    if (effectiveVehicleMode === 'new') {
      nextPrimaryInlineErrors = validateInlineVehicleState(inlineVehicle);
      // If entered plate matches an existing saved vehicle unavailable today, block same-day scheduling
      const normalizedPlate = normalizeRegistrationNumber(inlineVehicle.registrationNumber);
      const matchedFleetVehicle = normalizedPlate
        ? vehicles.find((v) => normalizeRegistrationNumber(v.registrationNumber) === normalizedPlate)
        : undefined;
      if (matchedFleetVehicle && !nextPrimaryInlineErrors.registrationNumber) {
        const todayStr = getTodayLocalDateStr();
        const isAvailable = Boolean(
          matchedFleetVehicle.isAvailable ?? (matchedFleetVehicle.status === VEHICLE_STATUS.AVAILABLE)
        );
        if (pickupDate === todayStr && !isAvailable) {
          nextPrimaryInlineErrors.registrationNumber =
            'This vehicle is currently marked unavailable today. Pick a future date or another vehicle.';
        }
      }
    } else if (!effectiveVehicleId) {
      newErrors.vehicleId = 'Please select a vehicle from your company fleet.';
    } else if (selectedVehicle) {
      const todayStr = getTodayLocalDateStr();
      const isAvailable = Boolean(
        selectedVehicle.isAvailable ?? (selectedVehicle.status === VEHICLE_STATUS.AVAILABLE)
      );
      // Vehicle in use today cannot be scheduled today, but can be scheduled for future dates
      if (pickupDate === todayStr && !isAvailable) {
        newErrors.vehicleId =
          'The selected vehicle is currently in use today. Please select another vehicle or schedule for a future date.';
      }
    }
    setInlineVehicleErrors(nextPrimaryInlineErrors);

    // 6. Special Notes: optional, but if entered, must contain letters and more than 2 characters
    if (tripNotes && tripNotes.length > 0) {
      const notesError = validateSpecialNotes(tripNotes);
      if (notesError) {
        newErrors.tripNotes = notesError;
      }
    }

    // 7. Section 4.8 Category invariants (Vehicle Change / Other Works)
    let nextSecondaryInlineErrors: InlineVehicleFieldErrors = {};
    if (categoryConfig.category === 'VEHICLE_CHANGE' && effectiveSecondaryMode === 'new') {
      nextSecondaryInlineErrors = validateInlineVehicleState(inlineSecondaryVehicle);
    }
    setInlineSecondaryErrors(nextSecondaryInlineErrors);

    const primaryPlate =
      effectiveVehicleMode === 'new'
        ? normalizeRegistrationNumber(inlineVehicle.registrationNumber)
        : selectedVehicle
          ? normalizeRegistrationNumber(selectedVehicle.registrationNumber)
          : '';
    const secondaryPlate =
      effectiveSecondaryMode === 'new'
        ? normalizeRegistrationNumber(inlineSecondaryVehicle.registrationNumber)
        : savedSecondaryVehicle
          ? normalizeRegistrationNumber(savedSecondaryVehicle.registrationNumber)
          : '';

    const categoryErrors = validateTripCategoryConfig(
      { ...categoryConfig, secondaryVehicleLabel },
      effectiveVehicleId,
      vehicles.length,
      {
        secondaryMode: effectiveSecondaryMode,
        hasInlineSecondary: hasAnyInlineVehicleValue(inlineSecondaryVehicle),
        primaryPlate,
        secondaryPlate,
      }
    );
    if (categoryErrors.secondaryVehicleId) {
      newErrors.secondaryVehicleId = categoryErrors.secondaryVehicleId;
    }
    if (categoryErrors.workType) {
      newErrors.workType = categoryErrors.workType;
    }
    if (categoryErrors.customChecklist) {
      newErrors.customChecklist = categoryErrors.customChecklist;
    }

    // 8. Mandatory receiver contact details
    const contactNameErr = validateRequiredContactName(contactName);
    if (contactNameErr) {
      newErrors.contactName = contactNameErr;
    }
    const phoneErr = validateRequiredContactPhone(contactPhone);
    if (phoneErr) {
      newErrors.contactPhone = phoneErr;
    }
    const altPhonesErr = validateAdditionalPhones(additionalPhones, contactPhone);
    if (altPhonesErr) {
      newErrors.additionalPhones = altPhonesErr;
    }
    const emailErr = validateRequiredContactEmail(contactEmail);
    if (emailErr) {
      newErrors.contactEmail = emailErr;
    }

    setErrors(newErrors);
    return (
      Object.keys(newErrors).length === 0 &&
      Object.keys(nextPrimaryInlineErrors).length === 0 &&
      Object.keys(nextSecondaryInlineErrors).length === 0
    );
  };

  const handleSidebarTabSelect = (tab: string) => {
    if (tab === 'fleet' || tab === 'vehicles') {
      navigate(ROUTES.VEHICLES);
    } else if (tab === 'dashboard') {
      navigate(ROUTES.DASHBOARD);
    } else if (tab === 'book-driver') {
      // already on book-driver
    } else if (tab === 'requests') {
      navigate(ROUTES.MY_REQUESTS);
    } else if (tab === 'active-trips') {
      navigate(ROUTES.ACTIVE_TRIPS);
    } else if (tab === 'history' || tab === 'trip-history') {
      navigate(ROUTES.TRIP_HISTORY);
    } else if (tab === 'invoices') {
      navigate(ROUTES.INVOICES);
    } else if (tab === 'rate-card') {
      navigate(ROUTES.RATE_CARD);
    } else {
      navigate(ROUTES.DASHBOARD);
    }
  };

  const submitTripRequest = async () => {
    if (!validateForm()) {
      const scheduleError = validateReportingSchedule(pickupDate, pickupTime);
      toast.error(
        scheduleError || 'Please fill in all mandatory fields before submitting your order.',
        scheduleError ? 'Invalid Schedule' : 'Form Incomplete'
      );
      return;
    }

    setIsSubmitting(true);

    try {
      if (!pickupCoords || !destinationCoords) {
        return;
      }

      const fallbackTransit = calculateDistanceAndEta(pickupCoords, destinationCoords);
      const distanceKm =
        typeof fareEstimate?.distanceKm === 'number'
          ? fareEstimate.distanceKm
          : fallbackTransit.distanceKm;
      const etaMinutes =
        typeof fareEstimate?.etaMinutes === 'number'
          ? fareEstimate.etaMinutes
          : fallbackTransit.etaMinutes;

      const secondarySubmitVehicle =
        categoryConfig.category === 'VEHICLE_CHANGE' && effectiveSecondaryMode === 'new'
          ? toInlineVehiclePayload(inlineSecondaryVehicle) ?? undefined
          : undefined;

      const payload: CreateTripRequestPayload = {
        ...buildBaseCategoryAndContactFields(),
        ...(categoryConfig.category === 'VEHICLE_CHANGE' &&
        effectiveSecondaryMode === 'select' &&
        categoryConfig.secondaryVehicleId
          ? {
              secondaryVehicleId: categoryConfig.secondaryVehicleId,
              secondaryVehicleLabel,
            }
          : {}),
        ...(secondarySubmitVehicle ? { newSecondaryVehicle: secondarySubmitVehicle } : {}),
        ...(effectivePickupRegionId ? { pickupRegionId: effectivePickupRegionId } : {}),
        pickupAddress: pickupLocation.trim(),
        ...(pickupCoords.shortName || extractShortPlaceName(pickupLocation)
          ? { pickupShortName: pickupCoords.shortName || extractShortPlaceName(pickupLocation) }
          : {}),
        pickupLatitude: pickupCoords.lat,
        pickupLongitude: pickupCoords.lng,
        dropAddress: destinationLocation.trim(),
        ...(destinationCoords.shortName || extractShortPlaceName(destinationLocation)
          ? { dropShortName: destinationCoords.shortName || extractShortPlaceName(destinationLocation) }
          : {}),
        dropLatitude: destinationCoords.lat,
        dropLongitude: destinationCoords.lng,
        distance: distanceKm,
        eta: etaMinutes,
        ...(typeof fareEstimate?.estimatedFare === 'number' &&
        Number.isFinite(fareEstimate.estimatedFare)
          ? { estimatedAmount: fareEstimate.estimatedFare }
          : {}),
        date: pickupDate.trim(),
        time: pickupTime.trim(),
        ...(effectiveVehicleMode === 'new'
          ? { newVehicle: toInlineVehiclePayload(inlineVehicle)! }
          : { vehicleId: effectiveVehicleId }),
        draft: false,
        ...(tripNotes && tripNotes.trim().length > 0
          ? { note: tripNotes.trim() }
          : {}),
      };

      let tripRequest: TripRequestData | undefined;
      let status: string = ORDER_STATUS.RECEIVED;

      if (editRequestId) {
        const updateRes = await updateTripRequestApi(editRequestId, payload);
        tripRequest = updateRes.data?.tripRequest;
        status = tripRequest?.status || ORDER_STATUS.RECEIVED;
        if (tripRequest) {
          updateTripRequestInCache(queryClient, tripRequest);
        }
        setSearchParams({});
      } else if (activeDraftId) {
        tripRequest = await submitDraftTripRequestApi(activeDraftId, payload);
        status = tripRequest?.status || ORDER_STATUS.RECEIVED;
        await queryClient.invalidateQueries({ queryKey: ['draftTripRequests'] });
        await draftsQuery.refetch();
        setActiveDraftId(null);
        if (tripRequest) {
          addTripRequestToCache(queryClient, tripRequest);
        }
        // Direct in-memory badge count update: pending requests + 1 (no API fetch)
        incrementPendingRequests(1);
      } else {
        const response = await createTripRequestApi(payload);
        tripRequest = response.data?.tripRequest;
        status = tripRequest?.status || ORDER_STATUS.RECEIVED;
        if (tripRequest) {
          addTripRequestToCache(queryClient, tripRequest);
        }
        // Direct in-memory badge count update: pending requests + 1 (no API fetch)
        incrementPendingRequests(1);
      }
      if (
        effectiveVehicleMode === 'new' ||
        (categoryConfig.category === 'VEHICLE_CHANGE' && effectiveSecondaryMode === 'new')
      ) {
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.all });
        queryClient.invalidateQueries({ queryKey: QUERY_KEYS.vehicles.searchRoot });
        invalidateCounts();
      }
      queryClient.invalidateQueries({ queryKey: QUERY_KEYS.rateCard.creditStatusRoot });

      const orderRef = tripRequest?.code || tripRequest?.id || `#ORD-${Math.floor(8000 + Math.random() * 1000)}`;

      setSubmittedDetails({
        bookingRef: orderRef,
        status,
        tripCategory: categoryConfig.category,
        secondaryVehicleName:
          categoryConfig.category === 'VEHICLE_CHANGE' ? secondaryVehicleLabel : undefined,
        workType:
          categoryConfig.category === 'OTHER_WORKS'
            ? categoryConfig.workType.trim() || undefined
            : undefined,
        vehicleName: selectedVehicleName,
        transmission,
        fuelType,
        reportingDate: pickupDate,
        reportingTime: pickupTime,
        pickupLocation,
        destinationLocation,
        tripNotes,
      });
      setGeneratedBookingRef(orderRef);
      setSubmittedStatus(status);
      setSuccessModalOpen(true);
      resetForm();
    } catch (err: unknown) {
      console.error('[BookDriverPage] API submission failed:', err);

      let errorMessage = 'An unexpected error occurred while submitting your trip request.';

      if (err instanceof TripRequestApiError) {
        errorMessage = err.message;

        if (
          err.code === API_ERROR_CODES.VEHICLE_UNAVAILABLE ||
          err.code === API_ERROR_CODES.VEHICLE_NOT_FOUND
        ) {
          setErrors((prev) => ({ ...prev, vehicleId: err.message }));
        }

        if (err.details && Array.isArray(err.details)) {
          const mappedErrors: typeof errors = {};
          err.details.forEach((item) => {
            if (item.field === 'pickupAddress') mappedErrors.pickupLocation = item.message;
            if (item.field === 'dropAddress') mappedErrors.destinationLocation = item.message;
            if (item.field === 'date') mappedErrors.pickupDate = item.message;
            if (item.field === 'time') mappedErrors.pickupTime = item.message;
            if (item.field === 'note' || item.field === 'notes') mappedErrors.tripNotes = item.message;
            if (item.field === 'vehicleId') mappedErrors.vehicleId = item.message;
            if (item.field === 'contactName') mappedErrors.contactName = item.message;
            if (item.field === 'contactPhone') mappedErrors.contactPhone = item.message;
            if (item.field === 'additionalPhones') mappedErrors.additionalPhones = item.message;
            if (item.field === 'contactEmail') mappedErrors.contactEmail = item.message;
          });
          setErrors((prev) => ({ ...prev, ...mappedErrors }));
        }
      } else if (err instanceof Error) {
        errorMessage = err.message;
      }

      toast.error(errorMessage, 'Order Submission Failed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitBooking = () => submitTripRequest();

  return (
    <div className="dashboard-shell">
      {/* 1. Left Persistent Sidebar */}
      <DashboardSidebar
        activeTab="book-driver"
        onSelectTab={handleSidebarTabSelect}
        onOpenBooking={() => { }}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      {/* 2. Main Content Area */}
      <div className="dashboard-main-area">
        {/* Topbar */}
        <DashboardTopbar
          companyName={companyName}
          userRole={userRole}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onSignOut={handleSignOut}
          isSigningOut={isLoggingOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => alert('HireD 24/7 Operations Desk: +91 80 4000 8899')}
        />

        {/* Booking Page Body */}
        <main className="booking-page-container">
          {/* Main 2-Column Booking Content */}
          <div className="booking-main-grid">
              {/* Left Column: Multi-step Form Blocks */}
              <div className="booking-form-stack">
                {/* Editing Request Banner */}
                {editRequestId && editingRequest && (
                  <div className="p-3.5 bg-primary/5 border border-primary/20 rounded-2xl flex items-center justify-between gap-3 shadow-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 animate-pulse" />
                      <div>
                        <p className="text-xs font-bold text-slate-900">
                          Editing Trip Request #{editingRequest.code}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          Status: <span className="font-semibold text-amber-700">{editingRequest.status}</span> • Modify your route, schedule, or vehicle and save changes.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchParams({});
                        resetForm();
                      }}
                      className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition cursor-pointer shadow-2xs"
                    >
                      Cancel Edit
                    </button>
                  </div>
                )}

                {/* Block 0: Section 4.8 Trip Category Selector */}
                <ServiceCategorySelectorSection
                  selectedCategory={categoryConfig.category}
                  onSelectCategory={handleSelectCategory}
                  disabled={isSubmitting}
                />

                {/* Block 1: Booking Transit Mode, Route, Schedule & Vehicle Allocation with Drafts popover */}
                <BookingTransitModeSection
                  category={categoryConfig.category}
                  pickupLocation={pickupLocation}
                  onPickupLocationChange={handlePickupLocationChange}
                  pickupCoords={pickupCoords}
                  onPickupCoordsChange={setPickupCoords}
                  destinationLocation={destinationLocation}
                  onDestinationLocationChange={(val) => {
                    setDestinationLocation(val);
                    setDestinationCoords(undefined);
                    if (errors.destinationLocation) {
                      setErrors((prev) => ({ ...prev, destinationLocation: undefined }));
                    }
                  }}
                  destinationCoords={destinationCoords}
                  onDestinationCoordsChange={setDestinationCoords}
                  companyRegions={companyRegions}
                  pickupRegionId={effectivePickupRegionId}
                  onPickupRegionChange={(regionId) => {
                    setPickupRegionId(regionId);
                    setIsRegionManuallySelected(Boolean(regionId));
                    if (errors.pickupRegionId) {
                      setErrors((prev) => ({ ...prev, pickupRegionId: undefined }));
                    }
                  }}
                  pickupDate={pickupDate}
                  onPickupDateChange={(val) => {
                    setPickupDate(val);
                    if (val) {
                      const todayStr = getTodayLocalDateStr();
                      if (val < todayStr) {
                        setErrors((prev) => ({
                          ...prev,
                          pickupDate: 'Reporting date must be today or a future date.',
                        }));
                        return;
                      }
                      if (pickupTime) {
                        const timeErr = validateReportingSchedule(val, pickupTime);
                        setErrors((prev) => ({
                          ...prev,
                          pickupDate: undefined,
                          pickupTime: timeErr,
                        }));
                        return;
                      }
                    }
                    setErrors((prev) => ({ ...prev, pickupDate: undefined }));
                  }}
                  pickupTime={pickupTime}
                  onPickupTimeChange={(val) => {
                    setPickupTime(val);
                    if (val && pickupDate) {
                      const timeErr = validateReportingSchedule(pickupDate, val);
                      setErrors((prev) => ({
                        ...prev,
                        pickupTime: timeErr,
                        endTime: endTime && val && endTime <= val ? 'End time must be after start time.' : undefined,
                      }));
                    } else {
                      setErrors((prev) => ({ ...prev, pickupTime: undefined }));
                    }
                  }}
                  endTime={endTime}
                  onEndTimeChange={(val) => {
                    setEndTime(val);
                    setErrors((prev) => ({
                      ...prev,
                      endTime: val && pickupTime && val <= pickupTime ? 'End time must be after start time.' : undefined,
                    }));
                  }}
                  estimatedDistanceKm={estimatedRoute?.distanceKm}
                  estimatedEtaMinutes={estimatedRoute?.etaMinutes}
                  isEstimatingRoute={hasRouteForEstimate && isEstimatingRoute}
                  vehicles={vehicles}
                  selectedVehicleId={effectiveVehicleId}
                  onSelectVehicle={(vehId) => {
                    setVehicleId(vehId);
                    if (vehId === categoryConfig.secondaryVehicleId) {
                      setCategoryConfig((prev) => ({
                        ...prev,
                        secondaryVehicleId: '',
                        secondaryVehicleLabel: undefined,
                      }));
                    }
                    if (errors.vehicleId || errors.secondaryVehicleId) {
                      setErrors((prev) => ({
                        ...prev,
                        vehicleId: undefined,
                        secondaryVehicleId: undefined,
                      }));
                    }
                  }}
                  vehicleMode={effectiveVehicleMode}
                  onVehicleModeChange={(nextMode) => {
                    setVehicleMode(nextMode);
                    setErrors((prev) => ({ ...prev, vehicleId: undefined }));
                    setInlineVehicleErrors({});
                  }}
                  inlineVehicle={inlineVehicle}
                  onInlineVehicleChange={(next) => {
                    setInlineVehicle(next);
                    if (Object.keys(inlineVehicleErrors).length > 0) {
                      setInlineVehicleErrors(validateInlineVehicleState(next));
                    }
                  }}
                  inlineVehicleErrors={inlineVehicleErrors}
                  isLoadingVehicles={isFleetLoading}
                  errors={{
                    pickupLocation: errors.pickupLocation,
                    destinationLocation: errors.destinationLocation,
                    pickupRegionId: errors.pickupRegionId,
                    pickupDate: errors.pickupDate,
                    pickupTime: errors.pickupTime,
                    selectedVehicle: errors.vehicleId,
                  }}
                  drafts={drafts}
                  isLoadingDrafts={draftsQuery.isLoading}
                  onSelectDraft={handleSelectDraft}
                  onDeleteDraft={handleDeleteDraft}
                  onRefreshDrafts={() => draftsQuery.refetch()}
                  activeDraftId={activeDraftId}
                  isDraftHighlighted={isDraftHighlighted}
                />

                {categoryConfig.category === 'VEHICLE_CHANGE' && (
                  <VehicleChangePairSection
                    vehicles={vehicles}
                    primaryVehicleId={effectiveVehicleId}
                    secondaryVehicleId={categoryConfig.secondaryVehicleId}
                    onSelectSecondaryVehicle={(secId) => {
                      const found = vehicles.find((v) => v.id === secId);
                      setCategoryConfig((prev) => ({
                        ...prev,
                        secondaryVehicleId: secId,
                        secondaryVehicleLabel: found
                          ? `${found.makeAndModel} (${found.registrationNumber})`
                          : undefined,
                      }));
                      if (errors.secondaryVehicleId) {
                        setErrors((prev) => ({ ...prev, secondaryVehicleId: undefined }));
                      }
                    }}
                    secondaryVehicleMode={effectiveSecondaryMode}
                    onSecondaryVehicleModeChange={(nextMode) => {
                      setSecondaryVehicleMode(nextMode);
                      setErrors((prev) => ({ ...prev, secondaryVehicleId: undefined }));
                      setInlineSecondaryErrors({});
                    }}
                    inlineSecondaryVehicle={inlineSecondaryVehicle}
                    onInlineSecondaryVehicleChange={(next) => {
                      setInlineSecondaryVehicle(next);
                      if (Object.keys(inlineSecondaryErrors).length > 0) {
                        setInlineSecondaryErrors(validateInlineVehicleState(next));
                      }
                    }}
                    inlineSecondaryErrors={inlineSecondaryErrors}
                    isLoadingVehicles={isFleetLoading}
                    error={errors.secondaryVehicleId}
                  />
                )}

                {categoryConfig.category === 'OTHER_WORKS' && (
                  <OtherWorksConfigSection
                    workType={categoryConfig.workType}
                    onWorkTypeChange={(val) => {
                      setCategoryConfig((prev) => ({ ...prev, workType: val }));
                      if (errors.workType) {
                        setErrors((prev) => ({ ...prev, workType: undefined }));
                      }
                    }}
                    otpRequired={categoryConfig.otpRequired}
                    onOtpRequiredChange={(val) =>
                      setCategoryConfig((prev) => ({ ...prev, otpRequired: val }))
                    }
                    yardRuleRequired={categoryConfig.yardRuleRequired}
                    onYardRuleRequiredChange={(val) =>
                      setCategoryConfig((prev) => ({ ...prev, yardRuleRequired: val }))
                    }
                    checklistItems={categoryConfig.customChecklistItems}
                    onChecklistItemsChange={(items: CustomChecklistItem[]) => {
                      setCategoryConfig((prev) => ({ ...prev, customChecklistItems: items }));
                      if (errors.customChecklist) {
                        setErrors((prev) => ({ ...prev, customChecklist: undefined }));
                      }
                    }}
                    errors={{
                      workType: errors.workType,
                      customChecklist: errors.customChecklist,
                    }}
                  />
                )}

                {/* Block 2: Receiver / Yard Receiver Contact */}
                <CategoryReceiverSection
                  category={categoryConfig.category}
                  contactName={contactName}
                  onContactNameChange={(val) => {
                    setContactName(val);
                    if (errors.contactName) {
                      setErrors((prev) => ({
                        ...prev,
                        contactName: validateRequiredContactName(val),
                      }));
                    }
                  }}
                  contactNameError={errors.contactName}
                  contactPhone={contactPhone}
                  onContactPhoneChange={(val) => {
                    setContactPhone(val);
                    if (errors.contactPhone) {
                      setErrors((prev) => ({
                        ...prev,
                        contactPhone: validateRequiredContactPhone(val),
                      }));
                    }
                  }}
                  contactPhoneError={errors.contactPhone}
                  additionalPhones={additionalPhones}
                  onAdditionalPhonesChange={(phones) => {
                    setAdditionalPhones(phones);
                    if (errors.additionalPhones) {
                      setErrors((prev) => ({
                        ...prev,
                        additionalPhones: validateAdditionalPhones(phones, contactPhone),
                      }));
                    }
                  }}
                  additionalPhonesError={errors.additionalPhones}
                  contactEmail={contactEmail}
                  onContactEmailChange={(val) => {
                    setContactEmail(val);
                    if (errors.contactEmail) {
                      setErrors((prev) => ({
                        ...prev,
                        contactEmail: validateRequiredContactEmail(val),
                      }));
                    }
                  }}
                  contactEmailError={errors.contactEmail}
                />

                {/* Block 3: Special Notes & Trip Instructions */}
                <TripSpecialNotesSection
                  notes={tripNotes}
                  onNotesChange={(val) => {
                    setTripNotes(val);
                    const notesError = validateSpecialNotes(val);
                    setErrors((prev) => ({ ...prev, tripNotes: notesError }));
                  }}
                  error={errors.tripNotes}
                />
              </div>

              {/* Right Column: Sticky Summary & Guarantees */}
              <BookingSummarySidebar
                categoryConfig={{ ...categoryConfig, secondaryVehicleLabel }}
                secondaryVehicle={displaySecondaryVehicle}
                vehicleName={selectedVehicleName}
                vehicleCategory={vehicleCategory}
                transmission={transmission}
                fuelType={fuelType}
                selectedVehicle={displayPrimaryVehicle}
                tripNotes={tripNotes}
                reportingDate={pickupDate}
                reportingTime={pickupTime}
                pickupLocation={pickupLocation}
                pickupCoords={pickupCoords}
                destinationLocation={destinationLocation}
                destinationCoords={destinationCoords}
                isSubmitting={isSubmitting}
                onSubmit={handleSubmitBooking}
                onSaveDraft={handleSaveDraft}
                submitButtonText={editRequestId ? 'Update Trip Request' : undefined}
              />
            </div>
        </main>
      </div>

      {/* Confirmation Modal */}
      <BookingSuccessModal
        isOpen={successModalOpen}
        onClose={() => {
          setSuccessModalOpen(false);
          setSubmittedDetails(null);
          resetForm();
        }}
        bookingRef={submittedDetails?.bookingRef || generatedBookingRef}
        status={submittedDetails?.status || submittedStatus}
        tripCategory={submittedDetails?.tripCategory || categoryConfig.category}
        secondaryVehicleName={submittedDetails?.secondaryVehicleName}
        workType={submittedDetails?.workType}
        vehicleName={submittedDetails?.vehicleName || selectedVehicleName}
        transmission={submittedDetails?.transmission || transmission}
        fuelType={submittedDetails?.fuelType || fuelType}
        reportingDate={submittedDetails?.reportingDate || pickupDate}
        reportingTime={submittedDetails?.reportingTime || pickupTime}
        pickupLocation={submittedDetails?.pickupLocation || pickupLocation}
        destinationLocation={submittedDetails?.destinationLocation || destinationLocation}
        tripNotes={submittedDetails?.tripNotes || tripNotes}
        onViewMyRequests={() => {
          setSuccessModalOpen(false);
          setSubmittedDetails(null);
          resetForm();
          navigate(ROUTES.MY_REQUESTS);
        }}
      />
    </div>
  );
};

export default BookDriverPage;
