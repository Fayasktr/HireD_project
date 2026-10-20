export interface DriverDeviceRegistrationDto {
  fcmToken?: string;
  platform?: 'android' | 'ios';
}
export interface RegisterDriverDto extends DriverDeviceRegistrationDto { name: string; email: string; phone: string; password: string; otp: string; }
export interface DriverRegistrationResult { driverId: string; status: 'PENDING'; nextStep: 'VEHICLE'; onboardingToken: string; }
export interface VerifyOtpDto { phone: string; otp: string; }
export interface DriverLoginDto extends DriverDeviceRegistrationDto {
  email: string;
  password: string;
}
export interface RefreshDriverTokenDto extends DriverDeviceRegistrationDto { refreshToken: string; }
export interface LogoutDriverDto { refreshToken: string; fcmToken?: string; }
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
  district: string | null;
  pincode: string | null;
  locality: string | null;
  vehicleType: string | null;
  vehicleNumber: string | null;
  vehicleModel: string | null;
}
