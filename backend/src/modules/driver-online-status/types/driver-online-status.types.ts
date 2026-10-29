export interface DriverOnlineStatusRecord {
  id: string;
  status: string;
  isOnline: boolean;
}

export interface UpdateOnlineStatusDto {
  isOnline: boolean;
}

export interface DriverOnlineStatusResponse {
  isOnline: boolean;
}

export interface IDriverOnlineStatusRepository {
  findById(driverId: string): Promise<DriverOnlineStatusRecord | null>;
  hasOngoingTrip(driverId: string): Promise<boolean>;
  updateOnlineStatus(driverId: string, isOnline: boolean): Promise<DriverOnlineStatusResponse>;
}
