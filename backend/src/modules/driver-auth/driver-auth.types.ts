export interface RegisterDriverDto { name: string; email: string; phone: string; password: string; otp: string; }
export interface DriverRegistrationResult { driverId: string; status: 'PENDING'; nextStep: 'UPLOAD_DOCUMENTS'; onboardingToken: string; }
export interface VerifyOtpDto { phone: string; otp: string; }
