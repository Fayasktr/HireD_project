import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_type.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/vehicle_type_tile.dart';
import 'package:flutter/material.dart';

/// 3-column grid of [VehicleTypeTile]s.
class VehicleTypeGrid extends StatelessWidget {
  const VehicleTypeGrid({
    super.key,
    required this.selected,
    required this.onSelected,
  });

  final VehicleType? selected;
  final ValueChanged<VehicleType> onSelected;

  @override
  Widget build(BuildContext context) {
    return GridView.count(
      crossAxisCount: 3,
      shrinkWrap: true,
      physics: const NeverScrollableScrollPhysics(),
      mainAxisSpacing: AppDimensions.vehicleTypeTileGap,
      crossAxisSpacing: AppDimensions.vehicleTypeTileGap,
      childAspectRatio: 108 / 92,
      children: [
        for (final type in VehicleType.values)
          VehicleTypeTile(
            type: type,
            isSelected: selected == type,
            onTap: () => onSelected(type),
          ),
      ],
    );
  }
}
