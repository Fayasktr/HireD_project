import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/constants/app_dimensions.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/pages/address_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/onboarding_prefixed_field.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';

Future<void> _pump(
  WidgetTester tester, {
  VoidCallback? onContinue,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 1200 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: AddressDetailsScreen(onContinue: onContinue),
    ),
  );
  await tester.pump();
}

FilledButton _cta(WidgetTester tester) =>
    tester.widget<FilledButton>(find.byType(FilledButton).last);

Future<void> _fillAddressBlock(
  WidgetTester tester, {
  required int blockIndex,
  required String house,
  required String street,
  required String district,
  required String state,
  required String pin,
}) async {
  final fields = find.byType(OnboardingPrefixedField);
  // Each block has 5 fields; permanent = 0–4, current = 5–9.
  final base = blockIndex * 5;

  Future<void> enter(int offset, String value) async {
    final field = fields.at(base + offset);
    await tester.ensureVisible(field);
    await tester.enterText(field, value);
    await tester.pump();
  }

  await enter(0, house);
  await enter(1, street);
  await enter(2, district);
  await enter(3, state);
  await enter(4, pin);
}

void main() {
  testWidgets('renders permanent, checkbox, current, and disabled Continue',
      (tester) async {
    await _pump(tester);

    expect(find.text(OnboardingStrings.addressTitle), findsOneWidget);
    expect(
      find.text(OnboardingStrings.permanentAddressSection),
      findsOneWidget,
    );
    expect(
      find.text(OnboardingStrings.currentAddressSection),
      findsOneWidget,
    );
    expect(
      find.text(OnboardingStrings.sameAsPermanentLabel),
      findsOneWidget,
    );
    expect(
      find.text(
        OnboardingStrings.stepLabel(3, AppDimensions.onboardingTotalSteps),
      ),
      findsOneWidget,
    );
    expect(_cta(tester).onPressed, isNull);
  });

  testWidgets('Continue stays disabled until permanent address is complete',
      (tester) async {
    await _pump(tester);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '6820',
    );
    expect(_cta(tester).onPressed, isNull);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );
    // Current address still empty and checkbox unchecked.
    expect(_cta(tester).onPressed, isNull);
  });

  testWidgets('same-as-permanent copies values and enables Continue',
      (tester) async {
    var continued = false;
    await _pump(tester, onContinue: () => continued = true);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );

    await tester.ensureVisible(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();

    final fields = tester
        .widgetList<OnboardingPrefixedField>(find.byType(OnboardingPrefixedField))
        .toList();
    expect(fields.length, 10);
    for (var i = 5; i < 10; i++) {
      expect(fields[i].enabled, isFalse);
    }
    expect(fields[5].controller.text, 'Rose Villa');
    expect(fields[9].controller.text, '682030');
    expect(_cta(tester).onPressed, isNotNull);

    await tester.tap(find.byType(FilledButton).last);
    await tester.pump();
    expect(continued, isTrue);
  });

  testWidgets('current address fields re-enable when checkbox cleared',
      (tester) async {
    await _pump(tester);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );

    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();
    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();

    final fields = tester
        .widgetList<OnboardingPrefixedField>(find.byType(OnboardingPrefixedField))
        .toList();
    for (var i = 5; i < 10; i++) {
      expect(fields[i].enabled, isTrue);
    }
    // Copied permanent values remain, so both blocks are still complete.
    expect(_cta(tester).onPressed, isNotNull);
  });

  testWidgets('separate current address enables Continue when both complete',
      (tester) async {
    var continued = false;
    await _pump(tester, onContinue: () => continued = true);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Rose Villa',
      street: 'MG Road',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );
    await _fillAddressBlock(
      tester,
      blockIndex: 1,
      house: 'Green Nest',
      street: 'Infopark',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682042',
    );

    expect(_cta(tester).onPressed, isNotNull);
    await tester.tap(find.byType(FilledButton).last);
    await tester.pump();
    expect(continued, isTrue);
  });

  testWidgets('checking same-as after filling both uses permanent values',
      (tester) async {
    await _pump(tester);

    await _fillAddressBlock(
      tester,
      blockIndex: 0,
      house: 'Permanent House',
      street: 'Perm Street',
      district: 'Thrissur',
      state: 'Kerala',
      pin: '680001',
    );
    await _fillAddressBlock(
      tester,
      blockIndex: 1,
      house: 'Current House',
      street: 'Curr Street',
      district: 'Ernakulam',
      state: 'Kerala',
      pin: '682030',
    );

    await tester.tap(find.text(OnboardingStrings.sameAsPermanentLabel));
    await tester.pump();

    final fields = tester
        .widgetList<OnboardingPrefixedField>(find.byType(OnboardingPrefixedField))
        .toList();
    expect(fields[5].controller.text, 'Permanent House');
    expect(fields[6].controller.text, 'Perm Street');
    expect(fields[7].controller.text, 'Thrissur');
    expect(fields[9].controller.text, '680001');
  });
}
