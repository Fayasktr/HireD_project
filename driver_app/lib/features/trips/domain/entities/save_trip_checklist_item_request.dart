import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';

/// Body for `PATCH /api/v1/driver/trips/:tripId/checklist` (one item per call).
///
/// The server rejects unknown fields, including `type` — the configured
/// type is stamped server-side from `customChecklistConfig`.
class SaveTripChecklistItemRequest {
  const SaveTripChecklistItemRequest({
    this.id,
    this.label,
    required this.completed,
    this.value,
    this.photoPath,
  });

  /// Config id when the step has one; omit for legacy id-less steps.
  final String? id;
  final String? label;
  final bool completed;
  final Object? value;
  final String? photoPath;

  factory SaveTripChecklistItemRequest.fromConfig(
    CustomChecklistConfigItem item, {
    required bool completed,
    Object? value,
    String? photoPath,
  }) {
    final trimmedId = item.id.trim();
    return SaveTripChecklistItemRequest(
      id: trimmedId.isEmpty ? null : trimmedId,
      label: trimmedId.isEmpty ? item.label : null,
      completed: completed,
      value: value,
      photoPath: photoPath,
    );
  }

  Map<String, dynamic> toJson() => {
        if (id != null && id!.trim().isNotEmpty) 'id': id!.trim(),
        if ((id == null || id!.trim().isEmpty) &&
            label != null &&
            label!.trim().isNotEmpty)
          'label': label!.trim(),
        'completed': completed,
        if (value != null) 'value': value,
        if (photoPath != null && photoPath!.trim().isNotEmpty)
          'photoPath': photoPath!.trim(),
      };
}
