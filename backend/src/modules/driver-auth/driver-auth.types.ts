export interface RegisterDriverDto { name: string; email: string; phone: string; password: string; otp: string; }
export interface DriverRegistrationResult { driverId: string; status: 'PENDING'; nextStep: 'UPLOAD_DOCUMENTS'; onboardingToken: string; }
export interface VerifyOtpDto { phone: string; otp: string; }
export interface DriverLoginDto { email: string; password: string; }
export interface RefreshDriverTokenDto { refreshToken: string; }

export type DriverAuthStatus = 'PENDING_ONBOARDING' | 'PENDING_REVIEW' | 'ACTIVE' | 'SUSPENDED';

export interface DriverSessionResult {
  driver: { id: string; phone: string; status: DriverAuthStatus };
  accessToken: string;
  refreshToken: string;
  onboardingToken?: string;
}
