import { NotFoundError } from '../../../shared/errors/app.error.js';
import { IDriverTripsRepository } from '../repositories/driver-trips.repository.js';
import {
  TripHistoryDetails,
  TripHistoryPage,
  TripHistoryQuery,
} from '../types/driver-trips.types.js';
import { TripPresentationMapper, tripPresentationMapper } from './trip-presentation.mapper.js';

export class TripHistoryQueryService {
  constructor(
    private readonly repository: IDriverTripsRepository,
    private readonly mapper: TripPresentationMapper = tripPresentationMapper,
  ) {}

  async getHistory(driverId: string, query: TripHistoryQuery): Promise<TripHistoryPage> {
    const records = await this.repository.findHistoryByDriverId(driverId, query);
    const hasNextPage = records.length > query.limit;
    const page = records.slice(0, query.limit);
    return {
      items: page.map((record) => this.mapper.toHistoryItem(record)),
      next_cursor: hasNextPage ? page.at(-1)?.id ?? null : null,
    };
  }

  async getHistoryDetails(driverId: string, tripId: string): Promise<TripHistoryDetails> {
    const record = await this.repository.findHistoryDetailsById(tripId, driverId);
    if (!record) throw new NotFoundError('Trip history', tripId);
    return this.mapper.toHistoryDetails(record);
  }
}
