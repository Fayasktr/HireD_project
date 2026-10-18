import 'package:driver_app/features/concern/domain/entities/concern_type.dart';
import 'package:driver_app/features/concern/presentation/content/concern_strings.dart';
import 'package:driver_app/features/concern/presentation/controllers/concern_form_controller.dart';
import 'package:driver_app/features/concern/presentation/models/concern_ui_models.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_form_sheet_host.dart';
import 'package:driver_app/features/concern/presentation/widgets/concern_info_banner.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:flutter/material.dart';

/// Emergency concern form as a modal bottom sheet.
class EmergencyConcernSheet extends StatelessWidget {
  const EmergencyConcernSheet({super.key, required this.trip, this.controller});

  final Trip trip;
  final ConcernFormController? controller;

  static final List<ConcernReasonOption> _reasons = [
    for (final reason in EmergencyConcernReason.values)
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
      builder: (_) => EmergencyConcernSheet(trip: trip),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ConcernFormSheetHost(
      trip: trip,
      type: ConcernType.emergency,
      title: ConcernStrings.emergencyTitle,
      actionLabel: ConcernStrings.submitEmergency,
      subtitle: ConcernStrings.emergencySubtitle,
      infoMessage: ConcernStrings.emergencyInfoBanner,
      infoTone: ConcernBannerTone.emergency,
      reasonOptions: _reasons,
      controller: controller,
    );
  }
}
