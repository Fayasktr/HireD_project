import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/hired_office_zone.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:material_ui/material_ui.dart';

/// Bottom sheet to pick one or more HireD office cities (FR-302).
///
/// First selected zone is treated as the primary region by callers.
class OfficeZonePickerSheet extends StatefulWidget {
  const OfficeZonePickerSheet({
    super.key,
    required this.zones,
    this.initial = const [],
  });

  final List<HiredOfficeZone> zones;
  final List<HiredOfficeZone> initial;

  static Future<List<HiredOfficeZone>?> show(
    BuildContext context, {
    required List<HiredOfficeZone> zones,
    List<HiredOfficeZone> initial = const [],
  }) {
    return showModalBottomSheet<List<HiredOfficeZone>>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (_) => OfficeZonePickerSheet(zones: zones, initial: initial),
    );
  }

  @override
  State<OfficeZonePickerSheet> createState() => _OfficeZonePickerSheetState();
}

class _OfficeZonePickerSheetState extends State<OfficeZonePickerSheet> {
  late final List<HiredOfficeZone> _selected;

  @override
  void initState() {
    super.initState();
    _selected = List<HiredOfficeZone>.of(widget.initial);
  }

  void _toggle(HiredOfficeZone zone) {
    setState(() {
      final index = _selected.indexWhere((item) => item.id == zone.id);
      if (index >= 0) {
        _selected.removeAt(index);
      } else {
        _selected.add(zone);
      }
    });
  }

  void _onDone() {
    Navigator.pop(context, List<HiredOfficeZone>.unmodifiable(_selected));
  }

  bool _isSelected(HiredOfficeZone zone) =>
      _selected.any((item) => item.id == zone.id);

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final maxHeight = MediaQuery.sizeOf(context).height * 0.7;

    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(maxHeight: maxHeight),
        child: Padding(
          padding: EdgeInsets.fromLTRB(
            AppDimensions.screenPaddingH,
            AppDimensions.space12,
            AppDimensions.screenPaddingH,
            AppDimensions.space16 + bottomInset,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Center(
                child: Container(
                  width: AppDimensions.sheetGrabberWidth,
                  height: AppDimensions.sheetGrabberHeight,
                  decoration: BoxDecoration(
                    color: AppColors.borderDefault,
                    borderRadius: BorderRadius.circular(
                      AppDimensions.sheetGrabberHeight / 2,
                    ),
                  ),
                ),
              ),
              const SizedBox(height: AppDimensions.space16),
              Text(
                OnboardingStrings.selectOfficeZoneTitle,
                style: AppTextStyles.titleMedium(color: AppColors.textPrimary),
              ),
              const SizedBox(height: AppDimensions.space12),
              Flexible(
                child: ListView.separated(
                  shrinkWrap: true,
                  itemCount: widget.zones.length,
                  separatorBuilder: (_, _) =>
                      const SizedBox(height: AppDimensions.space8),
                  itemBuilder: (context, index) {
                    final zone = widget.zones[index];
                    final selected = _isSelected(zone);
                    return Material(
                      color: Colors.transparent,
                      child: InkWell(
                        onTap: () => _toggle(zone),
                        borderRadius:
                            BorderRadius.circular(AppDimensions.radiusMd),
                        child: Ink(
                          decoration: BoxDecoration(
                            color: selected
                                ? AppColors.brandLight
                                : AppColors.surfaceCard,
                            borderRadius:
                                BorderRadius.circular(AppDimensions.radiusMd),
                            border: Border.all(
                              color: selected
                                  ? AppColors.primary
                                  : AppColors.borderDefault,
                            ),
                          ),
                          child: Padding(
                            padding: const EdgeInsets.symmetric(
                              horizontal: AppDimensions.space16,
                              vertical: AppDimensions.space12,
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    zone.name,
                                    style: AppTextStyles.bodyLarge(
                                      color: AppColors.textPrimary,
                                    ),
                                  ),
                                ),
                                if (selected)
                                  const Icon(
                                    Icons.check_rounded,
                                    color: AppColors.primary,
                                    size: AppDimensions.iconSm,
                                  ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    );
                  },
                ),
              ),
              const SizedBox(height: AppDimensions.space16),
              SizedBox(
                width: double.infinity,
                height: AppDimensions.inputHeight,
                child: FilledButton(
                  onPressed: _selected.isEmpty ? null : _onDone,
                  child: const Text(OnboardingStrings.doneLabel),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}
