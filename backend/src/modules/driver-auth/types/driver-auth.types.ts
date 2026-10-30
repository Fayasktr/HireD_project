export interface RegisterDriverDto {
  name: string;
  email: string;
  phone: string;
  password: string;
  otp: string;
  fcmToken?: string;
  platform?: 'ANDROID' | 'IOS' | 'android' | 'ios';
}
export interface DriverRegistrationResult { driverId: string; status: 'PENDING'; nextStep: 'VEHICLE'; onboardingToken: string; refreshToken: string; }
export interface VerifyOtpDto { phone: string; otp: string; }
export interface DriverLoginDto {
  email: string;
  password: string;
  fcmToken?: string;
  platform?: 'ANDROID' | 'IOS' | 'android' | 'ios';
}
export interface RefreshDriverTokenDto { refreshToken: string; }
export interface DriverLogoutDto { refreshToken: string; fcmToken?: string; }
export interface RegisterDeviceTokenDto { fcmToken: string; platform?: 'ANDROID' | 'IOS' | 'android' | 'ios'; }
export interface VerifyDriverPasswordResetOtpDto { phone: string; otp: string; }
export interface ResetDriverPasswordDto { resetToken: string; newPassword: string; }

export type DriverAuthStatus = 'PENDING_ONBOARDING' | 'PENDING_REVIEW' | 'ACTIVE' | 'SUSPENDED';

export interface DriverSessionResult {
  driver: { id: string; phone: string; status: DriverAuthStatus };
  accessToken: string;
  refreshToken: string;
  onboardingToken?: string;
}

export interface DriverProfile {
  id: string;
  driverCode: string;
  fullName: string;
  email: string | null;
  phone: string;
  status: DriverAuthStatus;
  zone: string | null;
  vehicleTypes: string[];
  fuelTypes: string[];
  gearTypes: string[];
  profileImageUrl: string | null;
}
