import 'package:driver_app/features/history/data/mappers/trip_outcome_mapper.dart';
import 'package:driver_app/features/history/domain/entities/trip_expense.dart';

class TripExpenseModel {
  const TripExpenseModel({
    required this.id,
    required this.type,
    required this.amountRupees,
    this.description,
    this.receiptUrl,
  });

  final String id;
  final String type;
  final int amountRupees;
  final String? description;
  final String? receiptUrl;

  factory TripExpenseModel.fromJson(Map<String, dynamic> json) {
    return TripExpenseModel(
      id: json['id'] as String? ?? '',
      type: json['type'] as String? ?? 'other',
      amountRupees: _asInt(json['amount']) ?? 0,
      description: json['description'] as String?,
      receiptUrl: json['receipt_url'] as String?,
    );
  }

  TripExpense toEntity() {
    return TripExpense(
      id: id,
      type: TripOutcomeMapper.expenseTypeFromApi(type),
      amountRupees: amountRupees,
      description: description,
      receiptUrl: receiptUrl,
    );
  }
}

int? _asInt(Object? value) {
  if (value is int) return value;
  if (value is num) return value.toInt();
  if (value is String) return int.tryParse(value);
  return null;
}
