import 'dart:math' as math;

import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/controllers/trip_evidence_flow_controller.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';

/// Dynamic checklist renderer for `OTHER_WORKS` pre-trip evidence.
class CustomChecklistSection extends StatelessWidget {
  const CustomChecklistSection({
    super.key,
    required this.items,
    required this.flow,
    required this.controllerFor,
    required this.onCapturePhoto,
    this.workType,
  });

  final List<CustomChecklistConfigItem> items;
  final TripEvidenceFlowController flow;
  final TextEditingController Function(String itemId) controllerFor;
  final ValueChanged<String> onCapturePhoto;
  final String? workType;

  @override
  Widget build(BuildContext context) {
    final trimmedWorkType = workType?.trim();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(TripsStrings.customChecklistTitle, style: AppTextStyles.titleSmall()),
        if (trimmedWorkType != null && trimmedWorkType.isNotEmpty) ...[
          const SizedBox(height: AppDimensions.space4),
          Text(
            trimmedWorkType,
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
        const SizedBox(height: AppDimensions.space8),
        AppSurfaceCard(
          padding: EdgeInsets.zero,
          child: Material(
            type: MaterialType.transparency,
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (var i = 0; i < items.length; i++) ...[
                  if (i > 0) const Divider(height: 1, color: AppColors.divider),
                  _buildRow(items[i]),
                ],
              ],
            ),
          ),
        ),
      ],
    );
  }

  String _itemLabel(CustomChecklistConfigItem item) {
    return item.required ? '${item.label} *' : item.label;
  }

  Widget _buildRow(CustomChecklistConfigItem item) {
    switch (item.type) {
      case CustomChecklistItemType.checkbox:
        return CheckboxListTile(
          key: ValueKey('checklist_checkbox_${item.id}'),
          value: flow.checklistCompletions[item.id] ?? false,
          onChanged: (v) => flow.setChecklistCheckbox(item.id, v ?? false),
          activeColor: AppColors.primary,
          contentPadding: const EdgeInsets.symmetric(
            horizontal: AppDimensions.space16,
            vertical: AppDimensions.space4,
          ),
          title: Text(
            _itemLabel(item),
            style: AppTextStyles.bodyMedium(color: AppColors.textPrimary),
          ),
          controlAffinity: ListTileControlAffinity.leading,
        );
      case CustomChecklistItemType.photo:
        return Padding(
          key: ValueKey('checklist_photo_${item.id}'),
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: LayoutBuilder(
            builder: (context, constraints) {
              final slotWidth = math.min(constraints.maxWidth, 220.0);
              return Align(
                alignment: Alignment.centerLeft,
                child: SizedBox(
                  width: slotWidth,
                  child: EvidencePhotoSlot(
                    label: _itemLabel(item),
                    imagePath: flow.checklistPhotoPaths[item.id],
                    onTap: () => onCapturePhoto(item.id),
                    onRetake: () => onCapturePhoto(item.id),
                  ),
                ),
              );
            },
          ),
        );
      case CustomChecklistItemType.number:
        return Padding(
          key: ValueKey('checklist_number_${item.id}'),
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _itemLabel(item),
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              AppTextField(
                controller: controllerFor(item.id),
                hintText: TripsStrings.checklistNumberHint,
                keyboardType: const TextInputType.numberWithOptions(
                  decimal: true,
                  signed: true,
                ),
                inputFormatters: [
                  FilteringTextInputFormatter.allow(RegExp(r'^-?\d*\.?\d*')),
                ],
                onChanged: (v) => flow.setChecklistNumber(item.id, v),
              ),
            ],
          ),
        );
      case CustomChecklistItemType.text:
        return Padding(
          key: ValueKey('checklist_text_${item.id}'),
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                _itemLabel(item),
                style: AppTextStyles.bodyMedium(
                  color: AppColors.textPrimary,
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              AppTextField(
                controller: controllerFor(item.id),
                hintText: TripsStrings.checklistTextHint,
                keyboardType: TextInputType.text,
                textCapitalization: TextCapitalization.sentences,
                onChanged: (v) => flow.setChecklistText(item.id, v),
              ),
            ],
          ),
        );
    }
  }
}
