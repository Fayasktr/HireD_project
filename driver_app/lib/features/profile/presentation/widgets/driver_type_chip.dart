import 'package:driver_app/features/profile/domain/entities/driver_type.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/shared/widgets/app_status_badge.dart';
import 'package:material_ui/material_ui.dart';

/// Read-only payout classification pill (`SALARIED` | `COMMISSION` | `OUTSOURCED`).
class DriverTypeChip extends StatelessWidget {
  const DriverTypeChip({
    super.key,
    required this.driverType,
  });

  final DriverType driverType;

  @override
  Widget build(BuildContext context) {
    final label = switch (driverType) {
      DriverType.salaried => ProfileStrings.driverTypeSalaried,
      DriverType.commission => ProfileStrings.driverTypeCommission,
      DriverType.outsourced => ProfileStrings.driverTypeOutsourced,
    };

    return Semantics(
      label: '${ProfileStrings.driverTypeLabel}: $label',
      child: AppStatusBadge(
        label: label,
        tone: AppStatusTone.info,
      ),
    );
  }
}
