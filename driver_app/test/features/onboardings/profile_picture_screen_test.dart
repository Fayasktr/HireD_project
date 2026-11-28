import 'package:driver_app/config/theme/app_theme.dart';
import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_bank_details.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_vehicle_capabilities.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_residential_address.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/repositories/onboarding_profile_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_profile_picture_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/resolve_profile_driver_name_usecase.dart';
import 'package:driver_app/features/onboardings/domain/usecases/upload_profile_picture_usecase.dart';
import 'package:driver_app/features/onboardings/presentation/content/onboarding_strings.dart';
import 'package:driver_app/features/onboardings/presentation/controllers/profile_picture_controller.dart';
import 'package:driver_app/features/onboardings/presentation/pages/address_details_screen.dart';
import 'package:driver_app/features/onboardings/presentation/pages/profile_picture_screen.dart';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

class _FakeImageRepository implements DocumentImageRepository {
  _FakeImageRepository(this.result);

  Either<Failure, PickedDocumentImage?> result;

  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async =>
      result;
}

class _FakeProfileRepository implements OnboardingProfileRepository {
  Either<Failure, Unit> uploadResult = const Right(unit);
  bool profileUploaded = false;

  @override
  Future<Either<Failure, PickedDocumentImage>> compressProfilePicture(
    PickedDocumentImage image,
  ) async =>
      Right(image);

  @override
  Future<Either<Failure, Unit>> uploadProfilePicture(
    PickedDocumentImage image,
  ) async {
    return uploadResult.fold(Left.new, (_) {
      profileUploaded = true;
      return const Right(unit);
    });
  }

  @override
  Future<bool> isProfilePictureUploaded() async => profileUploaded;

  @override
  Future<bool> isAddressSubmitted() async => true;

  @override
  Future<void> setAddressSubmitted({required bool value}) async {}

  @override
  Future<void> setProfilePictureUploaded({required bool value}) async {
    profileUploaded = value;
  }

  @override
  Future<String?> readDriverName() async => 'Arjun';

    @override
  Future<Either<Failure, Unit>> saveResidentialAddress(
    DriverResidentialAddress address,
  ) async => const Right(unit);

  @override
  Future<Either<Failure, DriverResidentialAddress>> getResidentialAddress() async =>
      Left(const ServerFailure('not implemented'));
@override
  Future<Either<Failure, Unit>> saveVehicleDetails(
    DriverVehicleCapabilities capabilities,
  ) =>
      Future.value(const Right(unit));

  @override
  Future<Either<Failure, Unit>> saveOperatingLocation(
    OperatingLocation location,
  ) =>
      Future.value(const Right(unit));

  @override
  Future<Either<Failure, Unit>> saveBankDetails(DriverBankDetails details) =>
      Future.value(const Right(unit));

  @override
  Future<bool> isBankDetailsSaved() async => false;

  @override
  Future<void> setBankDetailsSaved({required bool value}) async {}

  @override
  Future<Either<Failure, DriverBankAccount>> getBankDetails() =>
      Future.value(const Left(ServerFailure('unused')));
}

const _validImage = PickedDocumentImage(
  path: '/tmp/selfie.jpg',
  name: 'selfie.jpg',
  sizeInBytes: 2048,
);

ProfilePictureController _controllerWith({
  Either<Failure, PickedDocumentImage?>? pickResult,
  Either<Failure, Unit>? uploadResult,
  String? initialDriverName,
}) {
  final images = _FakeImageRepository(pickResult ?? const Right(_validImage));
  final profile = _FakeProfileRepository()
    ..uploadResult = uploadResult ?? const Right(unit);
  return ProfilePictureController(
    PickProfilePictureUseCase(images, profile),
    UploadProfilePictureUseCase(profile),
    ResolveProfileDriverNameUseCase(profile),
    initialDriverName: initialDriverName ?? 'Arjun',
  );
}

Future<void> _pump(
  WidgetTester tester, {
  required ProfilePictureController controller,
}) async {
  tester.view.physicalSize = const Size(390 * 3, 844 * 3);
  tester.view.devicePixelRatio = 3;
  addTearDown(tester.view.reset);

  await tester.pumpWidget(
    MaterialApp(
      theme: AppTheme.lightTheme,
      home: ProfilePictureScreen(controller: controller),
    ),
  );
  await tester.pump();
}

FilledButton _cta(WidgetTester tester) =>
    tester.widget<FilledButton>(find.byType(FilledButton).last);

Future<void> _chooseGallery(WidgetTester tester) async {
  await tester.tap(find.text(OnboardingStrings.profilePictureTapToAdd));
  await tester.pumpAndSettle();
  await tester.tap(find.text(OnboardingStrings.chooseFromGallery));
  await tester.pumpAndSettle();
}

void main() {
  testWidgets('renders title, tips, initial letter, and disabled Continue',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);

    expect(find.text(OnboardingStrings.profilePictureTitle), findsOneWidget);
    expect(find.text(OnboardingStrings.profilePictureTipsTitle), findsOneWidget);
    expect(find.text('A'), findsWidgets);
    expect(_cta(tester).onPressed, isNull);
  });

  testWidgets('Continue stays disabled until a selfie is selected',
      (tester) async {
    final controller = _controllerWith(pickResult: const Right(null));
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);
    await _chooseGallery(tester);

    expect(_cta(tester).onPressed, isNull);
    expect(find.text(OnboardingStrings.profilePictureTapToAdd), findsOneWidget);
  });

  testWidgets('selecting a selfie enables Continue and shows Change photo',
      (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);
    await _chooseGallery(tester);

    expect(_cta(tester).onPressed, isNotNull);
    expect(find.text(OnboardingStrings.profilePictureChange), findsOneWidget);
  });

  testWidgets('shows snackbar when picking fails', (tester) async {
    final controller = _controllerWith(
      pickResult: const Left(
        ValidationFailure('Only JPG or PNG images are supported'),
      ),
    );
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);
    await _chooseGallery(tester);

    expect(find.text('Only JPG or PNG images are supported'), findsOneWidget);
    expect(_cta(tester).onPressed, isNull);
  });

  testWidgets('successful upload navigates to address details', (tester) async {
    final controller = _controllerWith();
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);
    await _chooseGallery(tester);
    await tester.tap(find.byType(FilledButton).last);
    await tester.pumpAndSettle();

    expect(find.byType(AddressDetailsScreen), findsOneWidget);
    expect(find.byType(ProfilePictureScreen), findsNothing);
  });

  testWidgets('failed upload keeps the profile screen and shows error',
      (tester) async {
    final controller = _controllerWith(
      uploadResult: const Left(ServerFailure('Upload failed')),
    );
    addTearDown(controller.dispose);

    await _pump(tester, controller: controller);
    await _chooseGallery(tester);
    await tester.tap(find.byType(FilledButton).last);
    await tester.pumpAndSettle();

    expect(find.byType(ProfilePictureScreen), findsOneWidget);
    expect(find.text('Upload failed'), findsOneWidget);
    expect(find.byType(AddressDetailsScreen), findsNothing);
  });
}
