import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/vehicle_type_tile.dart';
import 'package:material_ui/material_ui.dart';

/// Single-row multi-select of [VehicleTypeTile]s (Car / Pickup / Van / Traveller).
class VehicleTypeGrid extends StatelessWidget {
  const VehicleTypeGrid({
    super.key,
    required this.selected,
    required this.onToggle,
  });

  final Set<VehicleType> selected;
  final ValueChanged<VehicleType> onToggle;

  @override
  Widget build(BuildContext context) {
    final types = VehicleType.selectableOnboardingTypes;
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        for (var i = 0; i < types.length; i++) ...[
          if (i > 0) const SizedBox(width: AppDimensions.vehicleTypeTileGap),
          Expanded(
            child: VehicleTypeTile(
              type: types[i],
              isSelected: selected.contains(types[i]),
              onTap: () => onToggle(types[i]),
            ),
          ),
        ],
      ],
    );
  }
}
