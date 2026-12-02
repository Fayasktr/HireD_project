// End-to-end onboarding test: registration → OTP → profile photo →
// address → vehicle + regions → document info/consent → per-document
// uploads → bank (skip) → home.
//
// Prerequisites (see repo dev setup):
// * Local backend running on the host (`backend/`, NODE_ENV=development,
//   Postgres via root docker-compose) — the app reaches it through
//   `API_BASE_URL=http://10.0.2.2:3000/api/v1` on the Android emulator.
// * Development OTP is the fixed code `123456`.
// * Grant notification permission once so the register-time permission
//   prompt cannot block the flow:
//   `adb shell pm grant com.hired.app android.permission.POST_NOTIFICATIONS`
//
// Camera: Flutter integration tests cannot drive the native camera app,
// so the platform image picker is stubbed to behave like a camera capture
// (it records `ImageSource.camera` and returns a real image file). The UI
// still picks "Take a photo" every time, and compression + upload-url +
// S3 PUT + complete calls run for real against the backend.

import 'dart:io';
import 'dart:ui' as ui;

import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/office_zone_dropdown_field.dart';
import 'package:driver_app/features/onboardings/presentation/widgets/office_zone_picker_sheet.dart';
import 'package:driver_app/main.dart' as app;
import 'package:driver_app/main_shell_screen.dart';
import 'package:driver_app/shared/widgets/app_button.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:image_picker_platform_interface/image_picker_platform_interface.dart';
import 'package:integration_test/integration_test.dart';

/// Stands in for the device camera: always "captures" the same photo file.
class FakeCameraPlatform extends ImagePickerPlatform {
  FakeCameraPlatform(this._imageFile);

  final File _imageFile;
  ImageSource? lastSource;
  int pickCount = 0;

  @override
  Future<XFile?> getImageFromSource({
    required ImageSource source,
    ImagePickerOptions options = const ImagePickerOptions(),
  }) async {
    lastSource = source;
    pickCount++;
    return XFile(
      _imageFile.path,
      name: 'camera_photo.jpg',
      mimeType: 'image/jpeg',
    );
  }

  @override
  Future<XFile?> getImage({
    required ImageSource source,
    double? maxWidth,
    double? maxHeight,
    int? imageQuality,
    CameraDevice preferredCameraDevice = CameraDevice.rear,
  }) =>
      getImageFromSource(source: source);
}

/// Draws a simple document-like photo and stores it as a file the
/// "camera" can hand back.
Future<File> createCameraPhoto() async {
  final recorder = ui.PictureRecorder();
  final canvas = Canvas(recorder, const Rect.fromLTWH(0, 0, 1200, 800));
  canvas.drawRect(
    const Rect.fromLTWH(0, 0, 1200, 800),
    Paint()..color = const Color(0xFFF5F2EA),
  );
  canvas.drawRect(
    const Rect.fromLTWH(80, 80, 1040, 640),
    Paint()
      ..color = const Color(0xFF28497C)
      ..style = PaintingStyle.stroke
      ..strokeWidth = 10,
  );
  final textPainter = TextPainter(
    text: const TextSpan(
      text: 'HIRE-D TEST DOCUMENT',
      style: TextStyle(color: Color(0xFF28497C), fontSize: 64),
    ),
    textDirection: TextDirection.ltr,
  )..layout();
  textPainter.paint(canvas, const Offset(140, 340));

  final image = await recorder.endRecording().toImage(1200, 800);
  final bytes = await image.toByteData(format: ui.ImageByteFormat.png);
  final dir = await Directory.systemTemp.createTemp('onboarding_camera');
  final file = File('${dir.path}/camera_photo.jpg');
  await file.writeAsBytes(bytes!.buffer.asUint8List(), flush: true);
  return file;
}

Future<void> pumpUntil(
  WidgetTester tester,
  Finder finder, {
  Duration timeout = const Duration(seconds: 60),
  String reason = '',
}) async {
  final end = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 250));
    if (finder.evaluate().isNotEmpty) return;
  }
  fail('Timed out (${timeout.inSeconds}s) waiting for: $finder $reason');
}

AppButton cta(WidgetTester tester, String label) =>
    tester.widget<AppButton>(find.widgetWithText(AppButton, label));

void expectCtaEnabled(WidgetTester tester, String label, bool enabled) {
  expect(
    cta(tester, label).enabled,
    enabled,
    reason: 'CTA "$label" should be ${enabled ? 'enabled' : 'disabled'}',
  );
}

Future<void> pumpUntilCtaEnabled(
  WidgetTester tester,
  String label, {
  Duration timeout = const Duration(seconds: 30),
}) async {
  final end = DateTime.now().add(timeout);
  while (DateTime.now().isBefore(end)) {
    await tester.pump(const Duration(milliseconds: 250));
    final finder = find.widgetWithText(AppButton, label);
    if (finder.evaluate().isNotEmpty &&
        tester.widget<AppButton>(finder).enabled) {
      return;
    }
  }
  fail('Timed out waiting for CTA "$label" to become enabled');
}

Future<void> tapCta(WidgetTester tester, String label) async {
  final finder = find.widgetWithText(AppButton, label);
  await tester.ensureVisible(finder);
  await tester.tap(finder);
  await tester.pump(const Duration(milliseconds: 300));
}

/// Enters [value] into the [index]-th text field on the current screen.
Future<void> enterFieldAt(
  WidgetTester tester,
  int index,
  String value,
) async {
  final finder = find.byType(TextFormField).at(index);
  await tester.ensureVisible(finder);
  await tester.tap(finder);
  await tester.enterText(finder, value);
  await tester.pump(const Duration(milliseconds: 200));
}

/// Taps [tapTarget], then chooses "Take a photo" in the source sheet.
Future<void> pickWithCamera(WidgetTester tester, Finder tapTarget) async {
  await tester.ensureVisible(tapTarget);
  await tester.tap(tapTarget);
  await pumpUntil(
    tester,
    find.text(OnboardingStrings.takePhoto),
    reason: 'image source sheet should offer the camera',
  );
  await tester.tap(find.text(OnboardingStrings.takePhoto));
  await tester.pump(const Duration(milliseconds: 500));
}

void main() {
  IntegrationTestWidgetsFlutterBinding.ensureInitialized();

  testWidgets(
    'driver completes onboarding from registration to home',
    (tester) async {
      // Fresh identity per run so registration never conflicts.
      final stamp = DateTime.now().millisecondsSinceEpoch;
      final phone =
          '9${(stamp % 1000000000).toString().padLeft(9, '0')}';
      final email = 'driver.it.$stamp@example.com';
      const password = 'Test@12345';

      final camera = FakeCameraPlatform(await createCameraPhoto());
      ImagePickerPlatform.instance = camera;

      // Start from a signed-out state even on repeat runs.
      await const FlutterSecureStorage().deleteAll();

      app.main();
      await tester.pump(const Duration(seconds: 1));

      // ---- Sign in → sign up ------------------------------------------
      await pumpUntil(
        tester,
        find.text('New to HireD? Create an account'),
        timeout: const Duration(seconds: 120),
        reason: 'splash should route a signed-out driver to sign in',
      );
      await tester.tap(find.text('New to HireD? Create an account'));
      await pumpUntil(tester, find.text('Create your account'));

      // Case: CTA stays disabled until the form is filled.
      expectCtaEnabled(tester, 'Create account', false);

      // Fields in order: full name, mobile, email, password, confirm.
      await enterFieldAt(tester, 0, 'Integration Driver');
      await enterFieldAt(tester, 1, phone);
      await enterFieldAt(tester, 2, email);
      await enterFieldAt(tester, 3, password);
      await enterFieldAt(tester, 4, password);
      await pumpUntilCtaEnabled(tester, 'Create account');
      await tapCta(tester, 'Create account');

      // ---- OTP ---------------------------------------------------------
      await pumpUntil(
        tester,
        find.text('Verify your mobile number'),
        timeout: const Duration(seconds: 60),
        reason: 'OTP screen after requesting the code',
      );
      expectCtaEnabled(tester, 'Verify', false);

      // Case: a wrong OTP is rejected and the driver stays on this screen.
      await tester.enterText(find.byType(TextField), '000000');
      await pumpUntilCtaEnabled(tester, 'Verify');
      await tapCta(tester, 'Verify');
      await pumpUntil(
        tester,
        find.textContaining('Invalid'),
        timeout: const Duration(seconds: 60),
        reason: 'wrong OTP should surface the backend error',
      );
      expect(find.text('Verify your mobile number'), findsOneWidget);

      // Development backends accept the fixed OTP 123456. Clear first:
      // enterText merges with the existing value and the 6-digit limiter
      // would truncate back to the wrong code.
      await tester.enterText(find.byType(TextField), '');
      await tester.pump(const Duration(milliseconds: 200));
      await tester.enterText(find.byType(TextField), '123456');
      await tester.pump(const Duration(milliseconds: 200));
      expect(
        tester.widget<TextField>(find.byType(TextField)).controller!.text,
        '123456',
      );
      await tapCta(tester, 'Verify');

      // ---- Profile photo (selfie) --------------------------------------
      await pumpUntil(
        tester,
        find.text(OnboardingStrings.profilePictureTitle),
        timeout: const Duration(seconds: 120),
        reason: 'registration should land on the profile photo step',
      );
      // Case: Continue stays disabled until a photo is picked.
      expectCtaEnabled(tester, OnboardingStrings.continueLabel, false);
      await pickWithCamera(
        tester,
        find.text(OnboardingStrings.profilePictureTapToAdd),
      );
      expect(camera.lastSource, ImageSource.camera);
      await pumpUntilCtaEnabled(tester, OnboardingStrings.continueLabel);
      await tapCta(tester, OnboardingStrings.continueLabel);

      // ---- Residential address -----------------------------------------
      await pumpUntil(
        tester,
        find.text(OnboardingStrings.addressTitle),
        timeout: const Duration(seconds: 120),
        reason: 'selfie upload should land on the address step',
      );
      await pumpUntil(tester, find.byType(TextFormField));
      expectCtaEnabled(tester, OnboardingStrings.continueLabel, false);

      // Permanent address block: house, street, district, state, PIN.
      await enterFieldAt(tester, 0, 'Rose Villa, Flat 2B');
      await enterFieldAt(tester, 1, 'MG Road, Kakkanad');
      await enterFieldAt(tester, 2, 'Ernakulam');
      await enterFieldAt(tester, 3, 'Kerala');
      await enterFieldAt(tester, 4, '682030');

      // Case: "same as permanent" fills the current address too.
      final sameAs = find.text(OnboardingStrings.sameAsPermanentLabel);
      await tester.ensureVisible(sameAs);
      await tester.tap(sameAs);
      await pumpUntilCtaEnabled(tester, OnboardingStrings.continueLabel);
      await tapCta(tester, OnboardingStrings.continueLabel);

      // ---- Vehicle + interested regions --------------------------------
      await pumpUntil(
        tester,
        find.text(OnboardingStrings.locationTitle),
        timeout: const Duration(seconds: 60),
        reason: 'address save should land on the vehicle step',
      );
      expectCtaEnabled(tester, OnboardingStrings.continueLabel, false);

      // Pick the first interested region.
      final zoneField = find.byType(OfficeZoneDropdownField);
      await tester.ensureVisible(zoneField);
      await tester.tap(zoneField);
      await pumpUntil(tester, find.byType(OfficeZonePickerSheet));
      final firstZone = find
          .descendant(
            of: find.byType(OfficeZonePickerSheet),
            matching: find.byType(InkWell),
          )
          .first;
      await tester.tap(firstZone);
      await tester.pump(const Duration(milliseconds: 300));
      await tester.tap(find.text(OnboardingStrings.doneLabel));
      await tester.pump(const Duration(milliseconds: 300));

      // "Van" needs no fuel/gear answers, unlike "Car".
      final van = find.text('Van');
      await tester.ensureVisible(van);
      await tester.tap(van);
      await pumpUntilCtaEnabled(tester, OnboardingStrings.continueLabel);
      await tapCta(tester, OnboardingStrings.continueLabel);

      // ---- Document info + consent --------------------------------------
      await pumpUntil(
        tester,
        find.text(OnboardingStrings.consentTitle),
        timeout: const Duration(seconds: 60),
        reason: 'vehicle save should land on the document info step',
      );
      // The driver is told what to keep ready before uploading anything.
      for (final type in [
        'Driving Licence',
        'Aadhaar Card',
        'PAN Card',
        'Police Clearance Certificate',
      ]) {
        expect(find.text(type), findsOneWidget, reason: '$type listed');
      }
      expect(find.text('Front and back'), findsWidgets);
      expect(find.text('Front only'), findsOneWidget);
      expect(find.text('Certificate photo'), findsOneWidget);
      expect(
        find.text(OnboardingStrings.privacyPolicyLink),
        findsOneWidget,
      );

      // Case: Continue stays disabled until consent is accepted.
      expectCtaEnabled(tester, OnboardingStrings.continueLabel, false);
      final consentBox = find.text(OnboardingStrings.consentCheckbox);
      await tester.ensureVisible(consentBox);
      await tester.tap(consentBox);
      await pumpUntilCtaEnabled(tester, OnboardingStrings.continueLabel);
      await tapCta(tester, OnboardingStrings.continueLabel);

      // ---- Documents: each upload is saved on its own Continue ----------
      Future<void> completeDocument({
        required String title,
        required List<String> slots,
        required String ctaLabel,
        required Finder next,
      }) async {
        await pumpUntil(tester, find.text(title), reason: '$title screen');
        // Case: Continue is blocked until every side is picked.
        expectCtaEnabled(tester, ctaLabel, false);
        for (var i = 0; i < slots.length; i++) {
          await pickWithCamera(tester, find.text(slots[i]));
          if (i < slots.length - 1) {
            expectCtaEnabled(tester, ctaLabel, false);
          }
        }
        await pumpUntilCtaEnabled(tester, ctaLabel);
        await tapCta(tester, ctaLabel);
        await pumpUntil(
          tester,
          next,
          timeout: const Duration(seconds: 120),
          reason: '$title upload should be saved before moving on',
        );
      }

      await completeDocument(
        title: 'Upload your Driving Licence',
        slots: const ['Front side', 'Back side'],
        ctaLabel: OnboardingStrings.uploadAndContinueLabel,
        next: find.text('Upload your Aadhaar Card'),
      );
      await completeDocument(
        title: 'Upload your Aadhaar Card',
        slots: const ['Front side', 'Back side'],
        ctaLabel: OnboardingStrings.uploadAndContinueLabel,
        next: find.text('Upload your PAN Card'),
      );
      await completeDocument(
        title: 'Upload your PAN Card',
        slots: const ['PAN card (front)'],
        ctaLabel: OnboardingStrings.uploadAndContinueLabel,
        next: find.text('Upload your Police Clearance Certificate'),
      );
      await completeDocument(
        title: 'Upload your Police Clearance Certificate',
        slots: const ['Certificate photo'],
        ctaLabel: OnboardingStrings.submitForReviewLabel,
        next: find.text(OnboardingStrings.bankTitle),
      );

      // Every photo in this run came from the camera:
      // 1 selfie + 2 licence + 2 Aadhaar + 1 PAN + 1 PCC.
      expect(camera.pickCount, 7);
      expect(camera.lastSource, ImageSource.camera);

      // ---- Bank details are optional ------------------------------------
      expect(find.text(OnboardingStrings.bankSkipHint), findsOneWidget);
      // Case: saving is blocked while the form is empty — but skipping
      // is always available.
      expectCtaEnabled(tester, OnboardingStrings.bankContinueLabel, false);
      final skip = find.text(OnboardingStrings.bankSkipLabel);
      await tester.ensureVisible(skip);
      await tester.tap(skip);

      // ---- Onboarding complete ------------------------------------------
      await pumpUntil(
        tester,
        find.byType(MainShellScreen),
        timeout: const Duration(seconds: 60),
        reason: 'skipping bank should finish onboarding at the home shell',
      );
    },
    timeout: const Timeout(Duration(minutes: 20)),
  );
}
