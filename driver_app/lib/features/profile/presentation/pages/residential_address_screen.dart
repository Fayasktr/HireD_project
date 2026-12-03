import 'package:driver_app/config/theme/app_colors.dart';
import 'package:driver_app/config/theme/app_text_styles.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/core/widgets/app_surface_card.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/address_fields_section.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/same_address_checkbox_card.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/address_details_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:driver_app/features/profile/presentation/widgets/personal_info_detail_row.dart';
import 'package:driver_app/features/profile/presentation/widgets/profile_state_views.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:driver_app/shared/widgets/app_snack_bar.dart';
import 'package:material_ui/material_ui.dart';

/// Profile → Residential address (view + edit for ACTIVE drivers).
class ResidentialAddressScreen extends StatefulWidget {
  const ResidentialAddressScreen({
    super.key,
    required this.controller,
  });

  final AddressDetailsController controller;

  @override
  State<ResidentialAddressScreen> createState() =>
      _ResidentialAddressScreenState();
}

class _ResidentialAddressScreenState extends State<ResidentialAddressScreen> {
  final _permanent = AddressFieldControllers();
  final _current = AddressFieldControllers();
  bool _sameAsPermanent = false;
  bool _formSeeded = false;

  @override
  void initState() {
    super.initState();
    widget.controller
      ..addListener(_onControllerChanged)
      ..load();
  }

  @override
  void dispose() {
    widget.controller.removeListener(_onControllerChanged);
    _permanent.dispose();
    _current.dispose();
    super.dispose();
  }

  void _onControllerChanged() {
    final address = widget.controller.address;
    if (address != null &&
        widget.controller.phase == ProfileLoadPhase.loaded &&
        (!_formSeeded || widget.controller.isEditing)) {
      _seedFrom(address);
      _formSeeded = true;
    }
    if (widget.controller.phase == ProfileLoadPhase.loading) {
      _formSeeded = false;
    }
    // Scaffold rebuilds via ListenableBuilder; seed local fields only.
  }

  void _seedFrom(DriverResidentialAddress address) {
    void apply(AddressFieldControllers c, ResidentialAddressFields f) {
      c.houseName.text = f.houseName;
      c.addressLine.text = f.addressLine;
      c.district.text = f.district;
      c.state.text = f.state;
      c.pinCode.text = f.pinCode;
    }

    apply(_permanent, address.permanent);
    apply(_current, address.current);
    _sameAsPermanent = address.sameAsPermanent;
  }

  void _onFieldsChanged() {
    if (_sameAsPermanent) {
      _current.copyFrom(_permanent);
    }
    setState(() {});
  }

  void _onSameAsPermanentChanged(bool value) {
    setState(() {
      _sameAsPermanent = value;
      if (value) {
        _current.copyFrom(_permanent);
      }
    });
  }

  Future<void> _onSave() async {
    if (_permanent.hasInvalidPin ||
        (!_sameAsPermanent && _current.hasInvalidPin)) {
      AppSnackBar.error(context, OnboardingStrings.addressInvalidPin);
      return;
    }
    if (!_permanent.isComplete ||
        (!_sameAsPermanent && !_current.isComplete)) {
      AppSnackBar.error(
        context,
        OnboardingStrings.addressRequiredBeforeContinue,
      );
      return;
    }
    if (_sameAsPermanent) {
      _current.copyFrom(_permanent);
    }

    final failure = await widget.controller.save(
      DriverResidentialAddress(
        sameAsPermanent: _sameAsPermanent,
        permanent: ResidentialAddressFields(
          houseName: _permanent.houseName.text,
          addressLine: _permanent.addressLine.text,
          district: _permanent.district.text,
          state: _permanent.state.text,
          pinCode: _permanent.pinCode.text,
        ),
        current: ResidentialAddressFields(
          houseName: _current.houseName.text,
          addressLine: _current.addressLine.text,
          district: _current.district.text,
          state: _current.state.text,
          pinCode: _current.pinCode.text,
        ),
      ),
    );
    if (!mounted) return;
    if (failure != null) {
      AppSnackBar.error(context, failure.message);
      return;
    }
    AppSnackBar.success(context, ProfileStrings.addressUpdated);
  }

  @override
  Widget build(BuildContext context) {
    final controller = widget.controller;
    return ListenableBuilder(
      listenable: controller,
      builder: (context, _) {
        return Scaffold(
          backgroundColor: AppColors.background,
          appBar: AppBar(
            title: Text(
              ProfileStrings.addressTitle,
              style: AppTextStyles.titleMedium(color: AppColors.onSurface),
            ),
            backgroundColor: AppColors.background,
            scrolledUnderElevation: 0,
            actions: [
              if (controller.canEdit &&
                  controller.phase == ProfileLoadPhase.loaded &&
                  !controller.isEditing)
                Padding(
                  padding: const EdgeInsets.only(right: AppDimensions.space8),
                  child: AppButton(
                    label: ProfileStrings.editCta,
                    variant: AppButtonVariant.text,
                    expand: false,
                    compact: true,
                    onPressed: controller.startEditing,
                  ),
                ),
            ],
          ),
          body: switch (controller.phase) {
            ProfileLoadPhase.initial ||
            ProfileLoadPhase.loading =>
              const ProfileLoadingView(),
            ProfileLoadPhase.noInternet => ProfileErrorView(
                title: ProfileStrings.errorNoInternetTitle,
                body: ProfileStrings.errorNoInternetBody,
                onRetry: controller.retry,
              ),
            ProfileLoadPhase.error => ProfileErrorView(
                title: ProfileStrings.errorTitle,
                body: controller.errorMessage ?? ProfileStrings.errorBody,
                onRetry: controller.retry,
              ),
            ProfileLoadPhase.unauthorized => const ProfileErrorView(
                title: ProfileStrings.unauthorizedTitle,
                body: ProfileStrings.unauthorizedBody,
              ),
            ProfileLoadPhase.notFound => const ProfileErrorView(
                title: ProfileStrings.addressNotFoundTitle,
                body: ProfileStrings.addressNotFoundBody,
              ),
            ProfileLoadPhase.loaded => Column(
                children: [
                  if (!controller.canEdit)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(
                        AppDimensions.screenPaddingH,
                        AppDimensions.space12,
                        AppDimensions.screenPaddingH,
                        0,
                      ),
                      child: Text(
                        ProfileStrings.profileReadOnlyWhileReview,
                        style: AppTextStyles.bodySmall(
                          color: AppColors.onSurfaceVariant,
                        ),
                      ),
                    ),
                  Expanded(
                    child: controller.isEditing
                        ? _EditBody(
                            permanent: _permanent,
                            current: _current,
                            sameAsPermanent: _sameAsPermanent,
                            isSaving: controller.isSaving,
                            onSameAsPermanentChanged: _onSameAsPermanentChanged,
                            onChanged: _onFieldsChanged,
                            onCancel: controller.cancelEditing,
                            onSave: _onSave,
                          )
                        : _ReadOnlyBody(address: controller.address!),
                  ),
                ],
              ),
          },
        );
      },
    );
  }
}

class _ReadOnlyBody extends StatelessWidget {
  const _ReadOnlyBody({required this.address});

  final DriverResidentialAddress address;

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space16,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      children: [
        Text(
          OnboardingStrings.permanentAddressSection,
          style: AppTextStyles.titleSmall(
            color: AppColors.onSurface,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: AppDimensions.space12),
        _AddressBlock(fields: address.permanent),
        const SizedBox(height: AppDimensions.space24),
        Text(
          OnboardingStrings.currentAddressSection,
          style: AppTextStyles.titleSmall(
            color: AppColors.onSurface,
            fontWeight: FontWeight.w700,
          ),
        ),
        const SizedBox(height: AppDimensions.space12),
        if (address.sameAsPermanent)
          AppSurfaceCard(
            color: AppColors.surfaceContainerLow,
            elevated: false,
            child: Text(
              OnboardingStrings.sameAsPermanentLabel,
              style: AppTextStyles.bodyMedium(color: AppColors.onSurfaceVariant),
            ),
          )
        else
          _AddressBlock(fields: address.current),
      ],
    );
  }
}

class _AddressBlock extends StatelessWidget {
  const _AddressBlock({required this.fields});

  final ResidentialAddressFields fields;

  @override
  Widget build(BuildContext context) {
    return AppSurfaceCard(
      child: Column(
        children: [
          PersonalInfoDetailRow(
            icon: Icons.home_outlined,
            label: OnboardingStrings.houseNameLabel,
            value: fields.houseName,
          ),
          PersonalInfoDetailRow(
            icon: Icons.signpost_outlined,
            label: OnboardingStrings.addressLineLabel,
            value: fields.addressLine,
          ),
          PersonalInfoDetailRow(
            icon: Icons.location_city_outlined,
            label: OnboardingStrings.addressDistrictLabel,
            value: fields.district,
          ),
          PersonalInfoDetailRow(
            icon: Icons.map_outlined,
            label: OnboardingStrings.addressStateLabel,
            value: fields.state,
          ),
          PersonalInfoDetailRow(
            icon: Icons.pin_outlined,
            label: OnboardingStrings.addressPinLabel,
            value: fields.pinCode,
            showDivider: false,
          ),
        ],
      ),
    );
  }
}

class _EditBody extends StatelessWidget {
  const _EditBody({
    required this.permanent,
    required this.current,
    required this.sameAsPermanent,
    required this.isSaving,
    required this.onSameAsPermanentChanged,
    required this.onChanged,
    required this.onCancel,
    required this.onSave,
  });

  final AddressFieldControllers permanent;
  final AddressFieldControllers current;
  final bool sameAsPermanent;
  final bool isSaving;
  final ValueChanged<bool> onSameAsPermanentChanged;
  final VoidCallback onChanged;
  final VoidCallback onCancel;
  final VoidCallback onSave;

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.paddingOf(context).bottom;

    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(
              AppDimensions.screenPaddingH,
              AppDimensions.space16,
              AppDimensions.screenPaddingH,
              AppDimensions.screenPaddingBottom,
            ),
            children: [
              AddressFieldsSection(
                title: OnboardingStrings.permanentAddressSection,
                controllers: permanent,
                onChanged: onChanged,
              ),
              const SizedBox(height: AppDimensions.space20),
              SameAddressCheckboxCard(
                value: sameAsPermanent,
                onChanged: onSameAsPermanentChanged,
              ),
              const SizedBox(height: AppDimensions.space20),
              AddressFieldsSection(
                title: OnboardingStrings.currentAddressSection,
                controllers: current,
                onChanged: onChanged,
                enabled: !sameAsPermanent,
              ),
            ],
          ),
        ),
        Container(
          width: double.infinity,
          padding: EdgeInsets.fromLTRB(
            AppDimensions.screenPaddingH,
            AppDimensions.bottomBarPaddingV,
            AppDimensions.screenPaddingH,
            AppDimensions.bottomBarPaddingV + bottomInset,
          ),
          decoration: const BoxDecoration(
            color: AppColors.surface,
            border: Border(
              top: BorderSide(color: AppColors.borderDefault),
            ),
            boxShadow: AppDimensions.elevation1,
          ),
          child: Row(
            children: [
              Expanded(
                child: AppButton(
                  label: ProfileStrings.cancelCta,
                  variant: AppButtonVariant.secondary,
                  enabled: !isSaving,
                  onPressed: onCancel,
                ),
              ),
              const SizedBox(width: AppDimensions.space12),
              Expanded(
                child: AppButton(
                  label: ProfileStrings.saveCta,
                  enabled: !isSaving,
                  isLoading: isSaving,
                  onPressed: onSave,
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}