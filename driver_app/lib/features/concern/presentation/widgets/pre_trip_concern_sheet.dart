import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:driver_app/features/concern/presentation/controllers/concern_form_controller.dart';
import 'package:driver_app/features/concern/presentation/models/concern_ui_models.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_form_sheet_host.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:flutter/material.dart';

/// Pre-trip concern form as a modal bottom sheet.
class PreTripConcernSheet extends StatelessWidget {
  const PreTripConcernSheet({super.key, required this.trip, this.controller});

  final Trip trip;
  final ConcernFormController? controller;

  static final List<ConcernReasonOption> _reasons = [
    for (final reason in PreTripConcernReason.values)
      ConcernReasonOption(
        apiValue: reason.apiValue,
        label: reason.label,
        icon: reason.icon,
      ),
  ];

  /// Opens the form sheet, then the shared success sheet on submit.
  /// Returns `true` when the concern was submitted successfully.
  static Future<bool> show(BuildContext context, {required Trip trip}) {
    return showConcernFormSheet(
      context: context,
      builder: (_) => PreTripConcernSheet(trip: trip),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ConcernFormSheetHost(
      trip: trip,
      type: ConcernType.preTrip,
      title: ConcernStrings.preTripTitle,
      actionLabel: ConcernStrings.submitConcern,
      subtitle: ConcernStrings.preTripSubtitle,
      infoMessage: ConcernStrings.preTripInfoBanner,
      reasonOptions: _reasons,
      controller: controller,
    );
  }
}
