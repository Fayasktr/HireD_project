export type VehicleCategory =
  | 'sedan'
  | 'suv'
  | 'luxury'
  | 'hatchback'
  | 'van';

export type VehicleTransmission = 'manual' | 'automatic';
export type VehicleFuelType = 'petrol' | 'diesel' | 'electric' | 'cng';
export type VehicleStatus = 'available' | 'on_trip' | 'maintenance';

export interface CompanyVehicle {
  id: string;
  registrationNumber: string; // e.g. "KL-32-AB-1234" (stored in uppercase with hyphens)
  makeAndModel: string;       // e.g. "Toyota Innova Crysta", "Tata Nexon EV"
  vehicleType: VehicleCategory;
  transmission: VehicleTransmission;
  fuelType: VehicleFuelType;
  status: VehicleStatus;
  addedAt?: string;
}

/**
 * Automatically formats Indian vehicle registration numbers in real-time.
 * Pattern: State(2)-RTO(2)-Series(1-2)-Number(4)
 * Examples:
 *   "KL" -> "KL-"
 *   "KL32" -> "KL-32-"
 *   "KL32AB" -> "KL-32-AB-"
 *   "KL32AB1234" -> "KL-32-AB-1234"
 */
export const formatVehicleRegistration = (val: string, prevVal: string = ''): string => {
  // If user deleted trailing hyphen via backspace, remove the character before it as well
  if (prevVal && prevVal.endsWith('-') && val === prevVal.slice(0, -1)) {
    val = val.slice(0, -1);
  }

  // Strip non-alphanumeric characters and convert to uppercase
  const raw = val.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!raw) return '';

  // 1. State letters (first up to 2 alphabets)
  const stateMatch = raw.match(/^[A-Z]{1,2}/);
  if (!stateMatch) return '';
  const state = stateMatch[0];
  let rest = raw.slice(state.length);

  if (state.length < 2) {
    return state;
  }
  if (!rest) {
    return `${state}-`;
  }

  // 2. RTO digits (up to 2 numbers)
  const rtoMatch = rest.match(/^[0-9]{1,2}/);
  if (!rtoMatch) {
    return `${state}-`;
  }
  const rto = rtoMatch[0];
  rest = rest.slice(rto.length);

  if (rto.length < 2 && !rest) {
    return `${state}-${rto}`;
  }
  if (!rest) {
    return `${state}-${rto}-`;
  }

  // 3. Series letters (up to 2 alphabets)
  const seriesMatch = rest.match(/^[A-Z]{1,2}/);
  if (!seriesMatch) {
    return `${state}-${rto}-`;
  }
  const series = seriesMatch[0];
  rest = rest.slice(series.length);

  if (series.length < 2 && !rest) {
    return `${state}-${rto}-${series}`;
  }
  if (!rest) {
    return `${state}-${rto}-${series}-`;
  }

  // 4. 4-digit unique registration number
  const numMatch = rest.match(/^[0-9]{1,4}/);
  if (!numMatch) {
    return `${state}-${rto}-${series}-`;
  }
  const num = numMatch[0];

  return `${state}-${rto}-${series}-${num}`;
};

export const INITIAL_COMPANY_VEHICLES: CompanyVehicle[] = [
  {
    id: 'veh-1',
    registrationNumber: 'KA-01-MJ-4920',
    makeAndModel: 'Toyota Innova Crysta 2.4 ZX',
    vehicleType: 'suv',
    transmission: 'automatic',
    fuelType: 'diesel',
    status: 'on_trip',
    addedAt: '2026-09-15',
  },
  {
    id: 'veh-2',
    registrationNumber: 'KA-03-NB-8812',
    makeAndModel: 'Tata Nexon EV Max Tech Lux',
    vehicleType: 'suv',
    transmission: 'automatic',
    fuelType: 'electric',
    status: 'available',
    addedAt: '2026-09-28',
  },
  {
    id: 'veh-3',
    registrationNumber: 'KA-05-MQ-3104',
    makeAndModel: 'Maruti Suzuki Dzire ZXi+ CNG',
    vehicleType: 'sedan',
    transmission: 'manual',
    fuelType: 'cng',
    status: 'available',
    addedAt: '2026-10-02',
  },
  {
    id: 'veh-4',
    registrationNumber: 'KA-04-MB-1090',
    makeAndModel: 'Mercedes-Benz E-Class E220d',
    vehicleType: 'luxury',
    transmission: 'automatic',
    fuelType: 'diesel',
    status: 'maintenance',
    addedAt: '2026-08-10',
  },
  {
    id: 'veh-5',
    registrationNumber: 'KA-02-VC-7721',
    makeAndModel: 'Force Urbania Premium Executive 12S',
    vehicleType: 'van',
    transmission: 'manual',
    fuelType: 'diesel',
    status: 'available',
    addedAt: '2026-10-10',
  },
];
