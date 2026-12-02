import 'package:driver_app/core/constants/app_assets.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/address_fields_section.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_hero.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/same_address_checkbox_card.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/why_we_need_this_card.dart';
import 'package:material_ui/material_ui.dart';

/// Scrollable permanent + current address form for onboarding.
class AddressDetailsBody extends StatelessWidget {
  const AddressDetailsBody({
    super.key,
    required this.permanent,
    required this.current,
    required this.sameAsPermanent,
    required this.onSameAsPermanentChanged,
    required this.onChanged,
  });

  final AddressFieldControllers permanent;
  final AddressFieldControllers current;
  final bool sameAsPermanent;
  final ValueChanged<bool> onSameAsPermanentChanged;
  final VoidCallback onChanged;

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      padding: const EdgeInsets.fromLTRB(
        AppDimensions.screenPaddingH,
        AppDimensions.space20,
        AppDimensions.screenPaddingH,
        AppDimensions.screenPaddingBottom,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const OnboardingHero(
            icon: AppAssets.mapPin,
            title: OnboardingStrings.addressTitle,
            subtitle: OnboardingStrings.addressSubtitle,
          ),
          const SizedBox(height: AppDimensions.space20),
          const WhyWeNeedThisCard(
            message: OnboardingStrings.addressWhyWeNeedThis,
          ),
          const SizedBox(height: AppDimensions.space20),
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
            enabled: !sameAsPermanent,
            onChanged: onChanged,
          ),
        ],
      ),
    );
  }
}
