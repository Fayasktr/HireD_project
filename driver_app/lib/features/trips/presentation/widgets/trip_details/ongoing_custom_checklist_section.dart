import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/trips/domain/entities/custom_checklist_item.dart';
import 'package:driver_app/features/trips/domain/entities/save_trip_checklist_item_request.dart';
import 'package:driver_app/features/trips/domain/entities/trip.dart';
import 'package:driver_app/features/trips/presentation/content/trips_strings.dart';
import 'package:driver_app/features/trips/presentation/evidence/trip_evidence_camera_capture.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:driver_app/shared/widgets/app_text_field.dart';
import 'package:driver_app/shared/widgets/evidence_photo_slot.dart';
import 'package:flutter/services.dart';
import 'package:fpdart/fpdart.dart' hide State;
import 'package:material_ui/material_ui.dart';

/// Editable OTHER_WORKS checklist on an ongoing trip.
///
/// Each step saves independently via PATCH so drivers can complete steps
/// in any order during the trip (photo when they get the item, ID when
/// they receive it, and so on).
class OngoingCustomChecklistSection extends StatefulWidget {
  const OngoingCustomChecklistSection({
    super.key,
    required this.trip,
    required this.onSave,
    this.capturePhoto,
  });

  final Trip trip;
  final Future<Either<Failure, List<CustomChecklistItemCompletion>>>
      Function(
    CustomChecklistConfigItem item,
    SaveTripChecklistItemRequest request,
  ) onSave;

  /// Test seam for camera capture.
  final Future<String?> Function(BuildContext context)? capturePhoto;

  @override
  State<OngoingCustomChecklistSection> createState() =>
      _OngoingCustomChecklistSectionState();
}

class _OngoingCustomChecklistSectionState
    extends State<OngoingCustomChecklistSection> {
  final Map<String, TextEditingController> _controllers = {};
  String? _savingKey;

  String _keyFor(CustomChecklistConfigItem item) =>
      item.id.isNotEmpty ? item.id : item.label;

  @override
  void initState() {
    super.initState();
    _seedControllers();
  }

  @override
  void didUpdateWidget(covariant OngoingCustomChecklistSection oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.trip.customChecklistItems !=
        widget.trip.customChecklistItems) {
      _seedControllers();
    }
  }

  void _seedControllers() {
    for (final item in widget.trip.customChecklistConfig ?? const []) {
      if (item.type != CustomChecklistItemType.number &&
          item.type != CustomChecklistItemType.text) {
        continue;
      }
      final saved = widget.trip.savedChecklistAnswer(item);
      final value = saved?.value;
      final text = value == null ? '' : '$value';
      final controller = _controllers.putIfAbsent(
        _keyFor(item),
        TextEditingController.new,
      );
      if (controller.text != text) controller.text = text;
    }
  }

  @override
  void dispose() {
    for (final controller in _controllers.values) {
      controller.dispose();
    }
    super.dispose();
  }

  Future<void> _save(
    CustomChecklistConfigItem item,
    SaveTripChecklistItemRequest request,
  ) async {
    if (_savingKey != null) return;
    setState(() => _savingKey = _keyFor(item));
    final result = await widget.onSave(item, request);
    if (!mounted) return;
    setState(() => _savingKey = null);
    result.fold(
      (failure) => AppSnackBar.error(context, failure.message),
      (_) => AppSnackBar.success(context, TripsStrings.checklistSaved),
    );
  }

  Future<void> _capturePhoto(CustomChecklistConfigItem item) async {
    final path = widget.capturePhoto != null
        ? await widget.capturePhoto!(context)
        : (await captureTripEvidencePhoto(context))?.path;
    if (path == null || !mounted) return;
    await _save(
      item,
      SaveTripChecklistItemRequest.fromConfig(
        item,
        completed: true,
        photoPath: path,
      ),
    );
  }

  void _saveTextOrNumber(CustomChecklistConfigItem item) {
    final raw = _controllers[_keyFor(item)]?.text.trim() ?? '';
    if (item.type == CustomChecklistItemType.number) {
      final parsed = num.tryParse(raw);
      if (parsed == null || !parsed.isFinite) {
        AppSnackBar.error(
          context,
          'Enter a valid number for "${item.label}"',
        );
        return;
      }
      _save(
        item,
        SaveTripChecklistItemRequest.fromConfig(
          item,
          completed: true,
          value: parsed,
        ),
      );
      return;
    }
    if (raw.isEmpty) {
      AppSnackBar.error(context, 'Enter details for "${item.label}"');
      return;
    }
    _save(
      item,
      SaveTripChecklistItemRequest.fromConfig(
        item,
        completed: true,
        value: raw,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final config = widget.trip.customChecklistConfig ?? const [];
    if (config.isEmpty) return const SizedBox.shrink();
    final done = config
        .where(
          (item) => widget.trip.savedChecklistAnswer(item)?.completed ?? false,
        )
        .length;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Expanded(
              child: Text(
                TripsStrings.customChecklistTitle,
                style: AppTextStyles.titleSmall(),
              ),
            ),
            Text(
              TripsStrings.checklistProgress(done, config.length),
              style: AppTextStyles.caption(color: AppColors.textSecondary),
            ),
          ],
        ),
        if (widget.trip.workType?.trim().isNotEmpty ?? false) ...[
          const SizedBox(height: AppDimensions.space4),
          Text(
            widget.trip.workType!.trim(),
            style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
          ),
        ],
        const SizedBox(height: AppDimensions.space8),
        Text(
          TripsStrings.ongoingChecklistSubtitle,
          style: AppTextStyles.bodyMedium(color: AppColors.textSecondary),
        ),
        const SizedBox(height: AppDimensions.space8),
        AppSurfaceCard(
          padding: EdgeInsets.zero,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (var i = 0; i < config.length; i++) ...[
                if (i > 0) const Divider(height: 1, color: AppColors.divider),
                _row(config[i]),
              ],
            ],
          ),
        ),
      ],
    );
  }

  Widget _row(CustomChecklistConfigItem item) {
    final saved = widget.trip.savedChecklistAnswer(item);
    final completed = saved?.completed ?? false;
    final saving = _savingKey == _keyFor(item);
    final label = item.required ? '${item.label} *' : item.label;

    switch (item.type) {
      case CustomChecklistItemType.checkbox:
        return CheckboxListTile(
          key: ValueKey('ongoing_checklist_checkbox_${_keyFor(item)}'),
          value: completed,
          onChanged: saving
              ? null
              : (value) => _save(
                    item,
                    SaveTripChecklistItemRequest.fromConfig(
                      item,
                      completed: value ?? false,
                    ),
                  ),
          activeColor: AppColors.primary,
          title: Text(label, style: AppTextStyles.bodyMedium()),
          controlAffinity: ListTileControlAffinity.leading,
        );
      case CustomChecklistItemType.photo:
        final savedPath = saved?.photoPath;
        final hasSavedPhoto =
            completed && savedPath != null && savedPath.isNotEmpty;
        return Padding(
          key: ValueKey('ongoing_checklist_photo_${_keyFor(item)}'),
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: AppTextStyles.bodyMedium(
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              if (hasSavedPhoto)
                Row(
                  children: [
                    const Icon(
                      Icons.check_circle_rounded,
                      size: AppDimensions.iconSm,
                      color: AppColors.success,
                    ),
                    const SizedBox(width: AppDimensions.space8),
                    Expanded(
                      child: Text(
                        TripsStrings.checklistPhotoSaved,
                        style: AppTextStyles.bodyMedium(
                          color: AppColors.successText,
                        ),
                      ),
                    ),
                    AppButton(
                      label: TripsStrings.checklistReopen,
                      variant: AppButtonVariant.text,
                      compact: true,
                      expand: false,
                      onPressed: saving
                          ? null
                          : () => _save(
                                item,
                                SaveTripChecklistItemRequest.fromConfig(
                                  item,
                                  completed: false,
                                ),
                              ),
                    ),
                  ],
                )
              else
                SizedBox(
                  width: 220,
                  child: EvidencePhotoSlot(
                    label: label,
                    imagePath: null,
                    onTap: saving ? () {} : () => _capturePhoto(item),
                    onRetake: saving ? () {} : () => _capturePhoto(item),
                  ),
                ),
              if (saving) ...[
                const SizedBox(height: AppDimensions.space8),
                const LinearProgressIndicator(),
              ],
            ],
          ),
        );
      case CustomChecklistItemType.number:
      case CustomChecklistItemType.text:
        final isNumber = item.type == CustomChecklistItemType.number;
        return Padding(
          key: ValueKey(
            'ongoing_checklist_${isNumber ? 'number' : 'text'}_${_keyFor(item)}',
          ),
          padding: const EdgeInsets.all(AppDimensions.space16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                label,
                style: AppTextStyles.bodyMedium(
                  fontWeight: FontWeight.w500,
                ),
              ),
              const SizedBox(height: AppDimensions.space8),
              AppTextField(
                controller: _controllers.putIfAbsent(
                  _keyFor(item),
                  TextEditingController.new,
                ),
                hintText: isNumber
                    ? TripsStrings.checklistNumberHint
                    : TripsStrings.checklistTextHint,
                keyboardType: isNumber
                    ? const TextInputType.numberWithOptions(decimal: true)
                    : TextInputType.text,
                textCapitalization: isNumber
                    ? TextCapitalization.none
                    : TextCapitalization.sentences,
                inputFormatters: isNumber
                    ? [
                        FilteringTextInputFormatter.allow(
                          RegExp(r'^-?\d*\.?\d*'),
                        ),
                      ]
                    : null,
              ),
              const SizedBox(height: AppDimensions.space8),
              Row(
                children: [
                  if (completed) ...[
                    const Icon(
                      Icons.check_circle_rounded,
                      size: AppDimensions.iconSm,
                      color: AppColors.success,
                    ),
                    const SizedBox(width: AppDimensions.space8),
                    Expanded(
                      child: Text(
                        TripsStrings.checklistSaved,
                        style: AppTextStyles.bodyMedium(
                          color: AppColors.successText,
                        ),
                      ),
                    ),
                  ] else
                    const Spacer(),
                  AppButton(
                    label: completed
                        ? TripsStrings.continueLabel
                        : TripsStrings.checklistCompleteStep,
                    variant: AppButtonVariant.secondary,
                    compact: true,
                    expand: false,
                    isLoading: saving,
                    onPressed:
                        saving ? null : () => _saveTextOrNumber(item),
                  ),
                ],
              ),
            ],
          ),
        );
    }
  }
}
