import 'package:driver_app/features/history/data/mappers/trip_outcome_mapper.dart';
import 'package:driver_app/features/history/domain/entities/trip_payout.dart';

class TripPayoutModel {
  const TripPayoutModel({
    required this.amountRupees,
    required this.status,
    this.creditedAt,
  });

  final int amountRupees;
  final String status;
  final DateTime? creditedAt;

  factory TripPayoutModel.fromJson(Map<String, dynamic> json) {
    return TripPayoutModel(
      amountRupees: _asInt(json['amount']) ?? 0,
      status: json['status'] as String? ?? 'none',
      creditedAt: _asDateTime(json['credited_at']),
    );
  }

  TripPayout toEntity() {
    return TripPayout(
      amountRupees: amountRupees,
      status: TripOutcomeMapper.payoutStatusFromApi(status),
      creditedAt: creditedAt,
    );
  }
}

int? _asInt(Object? value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  if (value is String) return int.tryParse(value);
  return null;
}

DateTime? _asDateTime(Object? value) {
  if (value is! String || value.isEmpty) return null;
  return DateTime.tryParse(value)?.toLocal();
}
