import 'package:driver_app/features/history/data/models/history_trip_model.dart';
import 'package:driver_app/features/history/domain/entities/history_page.dart';

class HistoryPageModel {
  const HistoryPageModel({
    required this.items,
    this.nextCursor,
  });

  final List<HistoryTripModel> items;
  final String? nextCursor;

  factory HistoryPageModel.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'];
    final items = <HistoryTripModel>[];
    if (rawItems is List) {
      for (final item in rawItems) {
        if (item is Map<String, dynamic>) {
          items.add(HistoryTripModel.fromJson(item));
        }
      }
    }
    return HistoryPageModel(
      items: items,
      nextCursor: json['next_cursor'] as String?,
    );
  }

  HistoryPage toEntity() {
    return HistoryPage(
      items: items.map((e) => e.toEntity()).toList(growable: false),
      nextCursor: nextCursor,
    );
  }
}
