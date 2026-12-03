import 'dart:io';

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
import 'package:flutter/services.dart';
import 'package:fpdart/fpdart.dart' hide State;
import 'package:material_ui/material_ui.dart';

/// OTHER_WORKS checklist on an ongoing trip, as a compact task list.
///
/// Each row shows the step, its state (green tick when done) and one action:
/// Complete (checkbox saves instantly; photo opens a capture/preview sheet;
/// text/number opens an entry sheet). Completed steps get Redo, and photos
/// also get Show to preview the saved image. Every save is independent via
/// PATCH so steps can be done in any order during the trip.
class OngoingCustomChecklistSection extends StatefulWidget {
  const OngoingCustomChecklistSection({
    super.key,
    required this.trip,
    required this.onSave,
    this.capturePhoto,
    this.readOnly = false,
  });

  final Trip trip;
  final Future<Either<Failure, List<CustomChecklistItemCompletion>>> Function(
    CustomChecklistConfigItem item,
    SaveTripChecklistItemRequest request,
  )
  onSave;

  /// Test seam for camera capture.
  final Future<String?> Function(BuildContext context)? capturePhoto;

  /// Preview mode (trip not started yet): rows render without actions.
  final bool readOnly;

  @override
  State<OngoingCustomChecklistSection> createState() =>
      _OngoingCustomChecklistSectionState();
}

class _OngoingCustomChecklistSectionState
    extends State<OngoingCustomChecklistSection> {
  String? _savingKey;

  /// Local file per item key for photos uploaded this session — after a
  /// save the trip only carries the S3 key, which cannot be previewed.
  final Map<String, String> _localPhotoPaths = {};

  String _keyFor(CustomChecklistConfigItem item) =>
      item.id.isNotEmpty ? item.id : item.label;

  Future<void> _save(
    CustomChecklistConfigItem item,
    SaveTripChecklistItemRequest request, {
    bool silent = false,
  }) async {
    if (_savingKey != null) return;
    setState(() => _savingKey = _keyFor(item));
    final result = await widget.onSave(item, request);
    if (!mounted) return;
    setState(() => _savingKey = null);
    result.fold((failure) => AppSnackBar.error(context, failure.message), (_) {
      if (!silent) {
        AppSnackBar.success(context, TripsStrings.checklistSaved);
      }
    });
  }

  Future<String?> _capture() {
    return widget.capturePhoto != null
        ? widget.capturePhoto!(context)
        : captureTripEvidencePhoto(context).then((file) => file?.path);
  }

  // ---- per-type actions -------------------------------------------------

  void _onComplete(CustomChecklistConfigItem item) {
    switch (item.type) {
      case CustomChecklistItemType.checkbox:
        _save(
          item,
          SaveTripChecklistItemRequest.fromConfig(item, completed: true),
        );
      case CustomChecklistItemType.photo:
        _showPhotoSheet(item);
      case CustomChecklistItemType.number:
      case CustomChecklistItemType.text:
        _showValueSheet(item);
    }
  }

  void _onRedo(CustomChecklistConfigItem item) {
    switch (item.type) {
      case CustomChecklistItemType.checkbox:
        _save(
          item,
          SaveTripChecklistItemRequest.fromConfig(item, completed: false),
        );
      case CustomChecklistItemType.photo:
        _showPhotoSheet(item);
      case CustomChecklistItemType.number:
      case CustomChecklistItemType.text:
        _showValueSheet(item);
    }
  }

  /// Capture -> preview -> Upload sheet for photo steps.
  Future<void> _showPhotoSheet(CustomChecklistConfigItem item) async {
    var localPath = await _capture();
    if (!mounted || localPath == null) return;

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.radiusLg),
        ),
      ),
      builder: (sheetContext) {
        return StatefulBuilder(
          builder: (sheetContext, setSheetState) {
            return SafeArea(
              child: Padding(
                padding: const EdgeInsets.all(AppDimensions.space16),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(item.label, style: AppTextStyles.titleMedium()),
                    const SizedBox(height: AppDimensions.space8),
                    Text(
                      TripsStrings.checklistPhotoStepHint,
                      style: AppTextStyles.bodyMedium(
                        color: AppColors.textSecondary,
                      ),
                    ),
                    const SizedBox(height: AppDimensions.space16),
                    if (localPath != null)
                      ClipRRect(
                        borderRadius: BorderRadius.circular(
                          AppDimensions.radiusMd,
                        ),
                        child: Image.file(
                          File(localPath!),
                          height: 220,
                          width: double.infinity,
                          fit: BoxFit.cover,
                          errorBuilder: (_, _, _) => Container(
                            height: 220,
                            color: AppColors.surfaceAlt,
                            alignment: Alignment.center,
                            child: const Icon(
                              Icons.image_not_supported_outlined,
                              color: AppColors.textMuted,
                            ),
                          ),
                        ),
                      ),
                    const SizedBox(height: AppDimensions.space16),
                    Row(
                      children: [
                        Expanded(
                          child: AppButton(
                            label: TripsStrings.checklistTakePhoto,
                            variant: AppButtonVariant.secondary,
                            onPressed: () async {
                              final path = await _capture();
                              if (path != null) {
                                setSheetState(() => localPath = path);
                              }
                            },
                          ),
                        ),
                        const SizedBox(width: AppDimensions.space12),
                        Expanded(
                          child: AppButton(
                            key: ValueKey(
                              'ongoing_checklist_upload_${_keyFor(item)}',
                            ),
                            label: TripsStrings.checklistUploadPhoto,
                            onPressed: localPath == null
                                ? null
                                : () {
                                    _localPhotoPaths[_keyFor(item)] =
                                        localPath!;
                                    Navigator.of(sheetContext).pop();
                                    _save(
                                      item,
                                      SaveTripChecklistItemRequest.fromConfig(
                                        item,
                                        completed: true,
                                        photoPath: localPath,
                                      ),
                                    );
                                  },
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  /// Preview dialog for a saved photo step.
  void _showSavedPhoto(
    CustomChecklistConfigItem item,
    CustomChecklistItemCompletion saved,
  ) {
    final path = saved.photoPath;
    // After a save the trip carries the S3 key (`trip-evidence/...`), not
    // the local file — preview the file captured this session instead.
    final localPath =
        _localPhotoPaths[_keyFor(item)] ??
        (path != null && !path.startsWith('trip-evidence/') ? path : null);
    final localFile = localPath != null ? File(localPath) : null;
    final canShowImage = localFile != null && localFile.existsSync();
    final networkUrl =
        path != null &&
            (path.startsWith('http://') || path.startsWith('https://'))
        ? path
        : null;

    showDialog<void>(
      context: context,
      builder: (dialogContext) => AlertDialog(
        title: Text(item.label),
        content: canShowImage
            ? Image.file(localFile, fit: BoxFit.contain)
            : networkUrl != null
            ? Image.network(networkUrl, fit: BoxFit.contain)
            : Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(
                    Icons.check_circle_rounded,
                    color: AppColors.success,
                  ),
                  const SizedBox(width: AppDimensions.space8),
                  Text(TripsStrings.checklistPhotoSaved),
                ],
              ),
        actions: [
          TextButton(
            key: ValueKey('ongoing_checklist_redo_${_keyFor(item)}_dialog'),
            onPressed: () {
              Navigator.of(dialogContext).pop();
              _showPhotoSheet(item);
            },
            child: Text(TripsStrings.checklistRedo),
          ),
          TextButton(
            onPressed: () => Navigator.of(dialogContext).pop(),
            child: Text(TripsStrings.continueLabel),
          ),
        ],
      ),
    );
  }

  /// Single-field bottom sheet for text / number steps.
  Future<void> _showValueSheet(CustomChecklistConfigItem item) async {
    final saved = widget.trip.savedChecklistAnswer(item);
    final value = await showModalBottomSheet<Object>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.radiusLg),
        ),
      ),
      builder: (_) => _ChecklistValueSheet(
        item: item,
        initialValue: saved?.value == null ? '' : '${saved!.value}',
        sheetKey: _keyFor(item),
      ),
    );
    if (value == null || !mounted) return;
    await _save(
      item,
      SaveTripChecklistItemRequest.fromConfig(
        item,
        completed: true,
        value: value,
      ),
    );
  }

  // ---- list UI ------------------------------------------------------------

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
          widget.readOnly
              ? TripsStrings.checklistPreviewSubtitle
              : TripsStrings.ongoingChecklistSubtitle,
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
    final key = _keyFor(item);

    final status = switch (item.type) {
      CustomChecklistItemType.photo =>
        completed
            ? TripsStrings.checklistPhotoSaved
            : TripsStrings.checklistPending,
      CustomChecklistItemType.number || CustomChecklistItemType.text =>
        completed && saved?.value != null
            ? TripsStrings.checklistValueSaved(saved!.value!)
            : TripsStrings.checklistPending,
      CustomChecklistItemType.checkbox =>
        completed ? TripsStrings.checklistSaved : TripsStrings.checklistPending,
    };

    return Padding(
      key: ValueKey('ongoing_checklist_row_$key'),
      padding: const EdgeInsets.symmetric(
        horizontal: AppDimensions.space12,
        vertical: AppDimensions.space8,
      ),
      child: Row(
        children: [
          Icon(
            completed
                ? Icons.check_circle_rounded
                : Icons.radio_button_unchecked_rounded,
            size: AppDimensions.iconMd,
            color: completed ? AppColors.success : AppColors.textMuted,
          ),
          const SizedBox(width: AppDimensions.space12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item.required ? '${item.label} *' : item.label,
                  style: AppTextStyles.bodyMedium(fontWeight: FontWeight.w500),
                ),
                const SizedBox(height: 2),
                Text(
                  status,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: AppTextStyles.bodySmall(
                    color: completed
                        ? AppColors.successText
                        : AppColors.textSecondary,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: AppDimensions.space8),
          if (widget.readOnly)
            const SizedBox.shrink()
          else if (saving)
            const SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          else if (!completed)
            AppButton(
              key: ValueKey('ongoing_checklist_complete_$key'),
              label: TripsStrings.checklistComplete,
              variant: AppButtonVariant.secondary,
              compact: true,
              expand: false,
              onPressed: () => _onComplete(item),
            )
          else ...[
            if (item.type == CustomChecklistItemType.photo)
              AppButton(
                key: ValueKey('ongoing_checklist_show_$key'),
                label: TripsStrings.checklistShow,
                variant: AppButtonVariant.text,
                compact: true,
                expand: false,
                onPressed: () => _showSavedPhoto(item, saved!),
              ),
            AppButton(
              key: ValueKey('ongoing_checklist_redo_$key'),
              label: TripsStrings.checklistRedo,
              variant: AppButtonVariant.text,
              compact: true,
              expand: false,
              onPressed: () => _onRedo(item),
            ),
          ],
        ],
      ),
    );
  }
}

/// Bottom sheet owning its text controller for one text/number step.
class _ChecklistValueSheet extends StatefulWidget {
  const _ChecklistValueSheet({
    required this.item,
    required this.initialValue,
    required this.sheetKey,
  });

  final CustomChecklistConfigItem item;
  final String initialValue;
  final String sheetKey;

  @override
  State<_ChecklistValueSheet> createState() => _ChecklistValueSheetState();
}

class _ChecklistValueSheetState extends State<_ChecklistValueSheet> {
  late final TextEditingController _controller;

  @override
  void initState() {
    super.initState();
    _controller = TextEditingController(text: widget.initialValue);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  void _submit() {
    final item = widget.item;
    final isNumber = item.type == CustomChecklistItemType.number;
    final raw = _controller.text.trim();
    if (isNumber) {
      final parsed = num.tryParse(raw);
      if (parsed == null || !parsed.isFinite) {
        AppSnackBar.error(context, 'Enter a valid number for "${item.label}"');
        return;
      }
      Navigator.of(context).pop(parsed);
      return;
    }
    if (raw.isEmpty) {
      AppSnackBar.error(context, 'Enter details for "${item.label}"');
      return;
    }
    Navigator.of(context).pop(raw);
  }

  @override
  Widget build(BuildContext context) {
    final item = widget.item;
    final isNumber = item.type == CustomChecklistItemType.number;
    return SafeArea(
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          AppDimensions.space16,
          AppDimensions.space16,
          AppDimensions.space16,
          AppDimensions.space16 + MediaQuery.of(context).viewInsets.bottom,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(item.label, style: AppTextStyles.titleMedium()),
            const SizedBox(height: AppDimensions.space16),
            AppTextField(
              key: ValueKey('ongoing_checklist_input_${widget.sheetKey}'),
              controller: _controller,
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
                  ? [FilteringTextInputFormatter.allow(RegExp(r'^-?\d*\.?\d*'))]
                  : null,
            ),
            const SizedBox(height: AppDimensions.space16),
            AppButton(
              key: ValueKey('ongoing_checklist_submit_${widget.sheetKey}'),
              label: TripsStrings.checklistSubmit,
              onPressed: _submit,
            ),
          ],
        ),
      ),
    );
  }
}
