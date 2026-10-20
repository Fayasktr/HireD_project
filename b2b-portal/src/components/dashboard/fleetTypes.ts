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
  registrationNumber: string; // e.g. "KA-01-MJ-4052" (stored in uppercase)
  makeAndModel: string;       // e.g. "Toyota Innova Crysta", "Tata Nexon EV"
  vehicleType: VehicleCategory;
  transmission: VehicleTransmission;
  fuelType: VehicleFuelType;
  status: VehicleStatus;
  addedAt?: string;
}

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
