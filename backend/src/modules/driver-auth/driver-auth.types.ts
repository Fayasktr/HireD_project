export interface RegisterDriverDto { name: string; email: string; phone: string; password: string; firebaseIdToken: string; }
export interface DriverRegistrationResult { driverId: string; status: 'PENDING'; nextStep: 'UPLOAD_DOCUMENTS'; }
