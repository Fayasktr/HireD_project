export interface CreateB2CPackageDto {
  name: string;
  description?: string;
  fixedPrice: number;
  includedKm: number;
  extraKmRate: number;
}

export interface UpdateB2CPackageDto {
  name?: string;
  description?: string;
  fixedPrice?: number;
  includedKm?: number;
  extraKmRate?: number;
  isActive?: boolean;
}

export interface B2CPackageResponse {
  id: string;
  name: string;
  description: string | null;
  fixedPrice: number;
  includedKm: number;
  extraKmRate: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface CreateB2CTripDto {
  customerName: string;
  customerPhone: string;
  packageId?: string;
  pickupAddress: string;
  dropAddress: string;
  pickupRegionId?: string;
  driverId: string;
  scheduledAt: string; // ISO date
  notes?: string;
}

export interface B2CTripResponse {
  tripId: string;
  tripCode: string;
  trackingToken: string;
  trackingUrl: string;
  dropOtp: string;
  customerName: string;
  customerPhone: string;
  package: B2CPackageResponse | null;
  driver: {
    id: string;
    driverCode: string;
    fullName: string;
    phone: string;
  };
  pickupAddress: string;
  dropAddress: string;
  scheduledAt: Date;
  status: string;
  createdAt: Date;
}

export interface PublicTrackingResponse {
  tripCode: string;
  status: string;
  customerName: string;
  pickupAddress: string;
  dropAddress: string;
  scheduledAt: Date;
  driver: {
    fullName: string;
    phone: string;
  } | null;
  package: {
    name: string;
    includedKm: number;
  } | null;
  customerRating: number | null;
  customerFeedback: string | null;
}

export interface SubmitCustomerFeedbackDto {
  rating: number; // 1-5
  feedback?: string;
}

export interface B2CInvoiceResponse {
  invoiceNumber: string;
  tripId: string;
  tripCode: string;
  customerName: string;
  customerPhone: string;
  packageName: string;
  basePrice: number;
  includedKm: number;
  actualKm: number;
  extraKm: number;
  extraKmRate: number;
  extraKmAmount: number;
  totalAmount: number;
  taxAmount: number;
  netPayable: number;
  invoicedAt: Date;
}
