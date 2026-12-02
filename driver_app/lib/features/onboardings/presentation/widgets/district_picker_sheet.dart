import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/domain/entities/kerala_district.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_svg/flutter_svg.dart';

/// Modal bottom sheet to search and pick one of Kerala's 14 districts.
class DistrictPickerSheet extends StatefulWidget {
  const DistrictPickerSheet({super.key, this.initial});

  final KeralaDistrict? initial;

  /// Shows the sheet and returns the confirmed district, or `null` if dismissed.
  static Future<KeralaDistrict?> show(
    BuildContext context, {
    KeralaDistrict? initial,
  }) {
    return showModalBottomSheet<KeralaDistrict>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AppColors.surfaceCard,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(
          top: Radius.circular(AppDimensions.sheetTopRadius),
        ),
      ),
      builder: (_) => DistrictPickerSheet(initial: initial),
    );
  }

  @override
  State<DistrictPickerSheet> createState() => _DistrictPickerSheetState();
}

class _DistrictPickerSheetState extends State<DistrictPickerSheet> {
  late KeralaDistrict? _selected = widget.initial;
  final _searchController = TextEditingController();
  String _query = '';

  List<KeralaDistrict> get _filtered {
    final q = _query.trim().toLowerCase();
    if (q.isEmpty) return KeralaDistrict.values;
    return KeralaDistrict.values
        .where((d) => d.label.toLowerCase().contains(q))
        .toList();
  }

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  void _onDone() {
    if (_selected == null) return;
    Navigator.pop(context, _selected);
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;
    final keyboard = MediaQuery.viewInsetsOf(context).bottom;
    final filtered = _filtered;

    return Padding(
      padding: EdgeInsets.only(bottom: keyboard),
      child: SizedBox(
        height: MediaQuery.sizeOf(context).height * 0.72,
        child: Column(
          children: [
            const SizedBox(height: AppDimensions.space12),
            const _Grabber(),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space12,
                AppDimensions.screenPaddingH,
                0,
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      OnboardingStrings.selectDistrictTitle,
                      style: AppTextStyles.titleMedium(
                        color: AppColors.textPrimary,
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: SvgPicture.asset(AppAssets.close),
                    visualDensity: VisualDensity.compact,
                  ),
                ],
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space12,
                AppDimensions.screenPaddingH,
                AppDimensions.space8,
              ),
              child: _SearchField(
                controller: _searchController,
                onChanged: (value) => setState(() => _query = value),
                onClear: () {
                  _searchController.clear();
                  setState(() => _query = '');
                },
              ),
            ),
            Expanded(
              child: ListView.builder(
                padding: const EdgeInsets.symmetric(
                  horizontal: AppDimensions.screenPaddingH,
                ),
                itemCount: filtered.length,
                itemBuilder: (context, index) {
                  final district = filtered[index];
                  return _DistrictRow(
                    district: district,
                    isSelected: _selected == district,
                    onTap: () => setState(() => _selected = district),
                  );
                },
              ),
            ),
            Padding(
              padding: EdgeInsets.fromLTRB(
                AppDimensions.screenPaddingH,
                AppDimensions.space16,
                AppDimensions.screenPaddingH,
                AppDimensions.space16 + bottomInset,
              ),
              child: SizedBox(
                width: double.infinity,
                height: AppDimensions.inputHeight,
                child: FilledButton(
                  onPressed: _selected == null ? null : _onDone,
                  child: Text(OnboardingStrings.doneLabel),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Grabber extends StatelessWidget {
  const _Grabber();

  @override
  Widget build(BuildContext context) {
    return Center(
      child: DecoratedBox(
        decoration: BoxDecoration(
          color: AppColors.dragHandle,
          borderRadius: BorderRadius.circular(AppDimensions.radiusSm),
        ),
        child: const SizedBox(
          width: AppDimensions.sheetGrabberWidth,
          height: AppDimensions.sheetGrabberHeight,
        ),
      ),
    );
  }
}

class _SearchField extends StatelessWidget {
  const _SearchField({
    required this.controller,
    required this.onChanged,
    required this.onClear,
  });

  final TextEditingController controller;
  final ValueChanged<String> onChanged;
  final VoidCallback onClear;

  @override
  Widget build(BuildContext context) {
    final hasText = controller.text.isNotEmpty;

    return SizedBox(
      height: AppDimensions.searchFieldHeight,
      child: TextField(
        controller: controller,
        onChanged: onChanged,
        style: AppTextStyles.bodyLarge(color: AppColors.textPrimary),
        decoration: InputDecoration(
          hintText: OnboardingStrings.searchDistrictHint,
          prefixIcon: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space12,
            ),
            child: SizedBox.square(
              dimension: AppDimensions.iconSm,
              child: SvgPicture.asset(
                AppAssets.search,
                fit: BoxFit.contain,
              ),
            ),
          ),
          prefixIconConstraints: const BoxConstraints(
            minWidth: AppDimensions.space32 + AppDimensions.space8,
            minHeight: AppDimensions.searchFieldHeight,
          ),
          suffixIcon: hasText
              ? IconButton(
                  onPressed: onClear,
                  icon: SizedBox.square(
                    dimension: AppDimensions.iconSm,
                    child: SvgPicture.asset(
                      AppAssets.close,
                      fit: BoxFit.contain,
                    ),
                  ),
                )
              : null,
          contentPadding: const EdgeInsets.symmetric(
            vertical: AppDimensions.space12,
          ),
        ),
      ),
    );
  }
}

class _DistrictRow extends StatelessWidget {
  const _DistrictRow({
    required this.district,
    required this.isSelected,
    required this.onTap,
  });

  final KeralaDistrict district;
  final bool isSelected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      child: SizedBox(
        height: AppDimensions.districtRowHeight,
        child: DecoratedBox(
          decoration: BoxDecoration(
            color: isSelected ? AppColors.brandLight : Colors.transparent,
            borderRadius: BorderRadius.circular(AppDimensions.radiusMd),
            border: isSelected
                ? Border.all(color: AppColors.primary, width: 1.5)
                : const Border(
                    bottom: BorderSide(color: AppColors.borderDefault),
                  ),
          ),
          child: Padding(
            padding: const EdgeInsets.symmetric(
              horizontal: AppDimensions.space16,
            ),
            child: Row(
              children: [
                Expanded(
                  child: Text(
                    district.label,
                    style: AppTextStyles.bodyLarge(
                      color: AppColors.textPrimary,
                      fontWeight:
                          isSelected ? FontWeight.w600 : FontWeight.w500,
                    ),
                  ),
                ),
                _RadioIndicator(isSelected: isSelected),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _RadioIndicator extends StatelessWidget {
  const _RadioIndicator({required this.isSelected});

  final bool isSelected;

  @override
  Widget build(BuildContext context) {
    const size = AppDimensions.iconSm;

    if (!isSelected) {
      return DecoratedBox(
        decoration: BoxDecoration(
          shape: BoxShape.circle,
          border: Border.all(color: AppColors.outlineVariant),
        ),
        child: const SizedBox.square(dimension: size),
      );
    }

    return DecoratedBox(
      decoration: const BoxDecoration(
        color: AppColors.primary,
        shape: BoxShape.circle,
      ),
      child: SizedBox.square(
        dimension: size,
        child: Center(
          child: SvgPicture.asset(
            AppAssets.checkSmall,
            colorFilter: const ColorFilter.mode(
              AppColors.onPrimary,
              BlendMode.srcIn,
            ),
          ),
        ),
      ),
    );
  }
}
