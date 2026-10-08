export interface RegisterDriverDto { name: string; email: string; phone: string; password: string; }
export interface VerifyDriverOtpDto { driverId: string; otp: string; }
export interface DriverRegistrationResult { driverId: string; status: 'PENDING'; nextStep: 'VERIFY_OTP'; }
