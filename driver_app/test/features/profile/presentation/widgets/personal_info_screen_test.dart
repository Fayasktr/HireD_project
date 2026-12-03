import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_personal_info.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_contact.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/personal_info_controller.dart';
import 'package:driver_app/features/profile/presentation/pages/edit_email_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/personal_info_screen.dart';
import 'package:driver_app/features/profile/presentation/pages/verify_contact_otp_screen.dart';
import 'package:material_ui/material_ui.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late PersonalInfoController controller;
  late UpdateDriverContact updateContact;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = PersonalInfoController(GetDriverPersonalInfo(repository));
    updateContact = UpdateDriverContact(repository);
  });

  tearDown(() => controller.dispose());

  Future<void> pumpScreen(
    WidgetTester tester, {
    String? profileImageUrl,
  }) async {
    tester.view.physicalSize = const Size(390 * 3, 1200 * 3);
    tester.view.devicePixelRatio = 3;
    addTearDown(tester.view.reset);

    await tester.pumpWidget(
      MaterialApp(
        home: PersonalInfoScreen(
          controller: controller,
          profileImageUrl: profileImageUrl,
          updateContact: updateContact,
        ),
      ),
    );
  }

  group('PersonalInfoScreen', () {
    testWidgets('should show loading label while personal info is loading',
        (tester) async {
      final gate = Completer<void>();
      repository.gate = () => gate.future;
      addTearDown(() {
        if (!gate.isCompleted) gate.complete();
      });

      await pumpScreen(tester);
      await tester.pump();

      expect(find.text(ProfileStrings.loadingLabel), findsOneWidget);
      expect(find.text(ProfileStrings.personalInfoTitle), findsOneWidget);

      gate.complete();
      await tester.pumpAndSettle();
    });

    testWidgets('should show personal fields when load succeeds',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text('Anjali Nair'), findsOneWidget);
      expect(find.text('AN'), findsOneWidget);
      expect(find.text('DRV-1001'), findsOneWidget);
      expect(find.text(ProfileStrings.statusActive), findsOneWidget);
      expect(find.text('anjali@example.com'), findsOneWidget);
      expect(find.text('+919876543210'), findsOneWidget);
      expect(find.text(ProfileStrings.personalInfoAccountDetails), findsOneWidget);
      expect(find.text(ProfileStrings.driverTypeLabel), findsOneWidget);
      expect(find.text(ProfileStrings.driverTypeCommission), findsOneWidget);
      expect(find.text(ProfileStrings.labelEmail), findsOneWidget);
      expect(find.text(ProfileStrings.labelPhone), findsOneWidget);
      expect(find.text(ProfileStrings.labelMemberSince), findsOneWidget);
      expect(find.text(ProfileStrings.personalInfoSecurity), findsOneWidget);
      expect(find.text(ProfileStrings.labelPassword), findsOneWidget);
      expect(find.text(ProfileStrings.passwordMasked), findsOneWidget);
      expect(find.text(ProfileStrings.emailUnverifiedBadge), findsOneWidget);
      expect(find.text(ProfileStrings.verifyEmailCta), findsOneWidget);
      expect(find.text(ProfileStrings.editProfilePhoto), findsNothing);
    });

    testWidgets('should show Verified badge when emailVerified is true',
        (tester) async {
      repository.personalInfoResult =
          Right(samplePersonalInfo(emailVerified: true));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.emailVerifiedBadge), findsOneWidget);
      expect(find.text(ProfileStrings.verifyEmailCta), findsNothing);
    });

    testWidgets('should show Not provided when email is null', (tester) async {
      repository.personalInfoResult = Right(samplePersonalInfo(email: null));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.notProvided), findsWidgets);
      expect(find.text('anjali@example.com'), findsNothing);
      expect(find.text(ProfileStrings.emailUnverifiedBadge), findsNothing);
      expect(find.text(ProfileStrings.verifyEmailCta), findsOneWidget);
    });

    testWidgets('should open verify dialog then send OTP to current email',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      await tester.tap(find.text(ProfileStrings.verifyEmailCta));
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.verifyEmailDialogTitle), findsOneWidget);
      expect(
        find.text(ProfileStrings.verifyEmailDialogBody('anjali@example.com')),
        findsOneWidget,
      );

      await tester.tap(find.text(ProfileStrings.verifyEmailSendCta));
      // OTP screen starts a resend timer — avoid pumpAndSettle.
      await tester.pump();
      await tester.pump(const Duration(milliseconds: 50));

      expect(repository.sendEmailOtpCalls, 1);
      expect(repository.lastEmailOtpEmail, 'anjali@example.com');
      expect(find.byType(VerifyContactOtpScreen), findsOneWidget);
    });

    testWidgets('should open edit email when Change is chosen in verify dialog',
        (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      await tester.tap(find.text(ProfileStrings.verifyEmailCta));
      await tester.pumpAndSettle();
      await tester.tap(find.text(ProfileStrings.verifyEmailChangeCta));
      await tester.pumpAndSettle();

      expect(find.byType(EditEmailScreen), findsOneWidget);
      expect(repository.sendEmailOtpCalls, 0);
    });

    testWidgets('should show send-OTP error from API without leaving screen',
        (tester) async {
      repository.sendEmailOtpResult =
          const Left(ConflictFailure('A driver with this email already exists'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      await tester.tap(find.text(ProfileStrings.verifyEmailCta));
      await tester.pumpAndSettle();
      await tester.tap(find.text(ProfileStrings.verifyEmailSendCta));
      await tester.pumpAndSettle();

      expect(
        find.text('A driver with this email already exists'),
        findsOneWidget,
      );
      expect(find.byType(VerifyContactOtpScreen), findsNothing);
      expect(find.text(ProfileStrings.personalInfoTitle), findsOneWidget);
    });

    testWidgets('should show no-internet state with retry when offline',
        (tester) async {
      repository.personalInfoResult = const Left(NetworkFailure('offline'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorNoInternetTitle), findsOneWidget);
      expect(find.text(ProfileStrings.errorNoInternetBody), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });

    testWidgets('should show error state with retry when server fails',
        (tester) async {
      repository.personalInfoResult = const Left(ServerFailure('boom'));

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.errorTitle), findsOneWidget);
      expect(find.text(ProfileStrings.retry), findsOneWidget);
    });

    testWidgets('should show unauthorized state when session is expired',
        (tester) async {
      repository.personalInfoResult = const Left(UnauthorizedFailure());

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.unauthorizedTitle), findsOneWidget);
      expect(find.text(ProfileStrings.unauthorizedBody), findsOneWidget);
    });

    testWidgets('should show not-found state when driver is missing',
        (tester) async {
      repository.personalInfoResult = const Left(NotFoundFailure());

      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.text(ProfileStrings.notFoundTitle), findsOneWidget);
      expect(find.text(ProfileStrings.notFoundBody), findsOneWidget);
    });

    testWidgets('should load again when retry is tapped after network failure',
        (tester) async {
      repository.personalInfoResult = const Left(NetworkFailure('offline'));
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      repository.personalInfoResult = Right(samplePersonalInfo());
      await tester.tap(find.text(ProfileStrings.retry));
      await tester.pumpAndSettle();

      expect(repository.personalInfoCalls, 2);
      expect(find.text('Anjali Nair'), findsOneWidget);
    });

    testWidgets('should expose pull-to-refresh when loaded', (tester) async {
      await pumpScreen(tester);
      await tester.pumpAndSettle();

      expect(find.byType(RefreshIndicator), findsOneWidget);
    });
  });
}
