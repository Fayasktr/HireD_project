import 'package:driver_app/features/profile/domain/entities/driver_account_status.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';

/// Account lifecycle pill from Prisma `DriverStatus`.
class DriverAccountStatusChip extends StatelessWidget {
  const DriverAccountStatusChip({
    super.key,
    required this.status,
  });

  final DriverAccountStatus status;

  /// Convenience when only the raw API / `/me` string is available.
  factory DriverAccountStatusChip.fromApi(
    String? apiStatus, {
    Key? key,
  }) {
    return DriverAccountStatusChip(
      key: key,
      status: DriverAccountStatus.fromApi(apiStatus),
    );
  }

  @override
  Widget build(BuildContext context) {
    final (label, tone, icon) = switch (status) {
      DriverAccountStatus.active => (
          ProfileStrings.statusActive,
          AppStatusTone.success,
          Icons.check_circle_outline_rounded,
        ),
      DriverAccountStatus.pendingOnboarding => (
          ProfileStrings.statusPendingOnboarding,
          AppStatusTone.warning,
          Icons.pending_outlined,
        ),
      DriverAccountStatus.pendingReview => (
          ProfileStrings.statusPendingReview,
          AppStatusTone.warning,
          Icons.hourglass_top_rounded,
        ),
      DriverAccountStatus.suspended => (
          ProfileStrings.statusSuspended,
          AppStatusTone.error,
          Icons.block_outlined,
        ),
      DriverAccountStatus.unknown => (
          ProfileStrings.statusUnknown,
          AppStatusTone.info,
          Icons.help_outline_rounded,
        ),
    };

    return Semantics(
      label: label,
      child: AppStatusBadge(label: label, tone: tone, icon: icon),
    );
  }
}
