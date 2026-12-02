import 'dart:async';

import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/onboardings/domain/entities/image_pick_source.dart';
import 'package:driver_app/features/onboardings/domain/entities/picked_document_image.dart';
import 'package:driver_app/features/onboardings/domain/repositories/document_image_repository.dart';
import 'package:driver_app/features/onboardings/domain/usecases/pick_document_image_usecase.dart';
import 'package:driver_app/features/profile/domain/entities/bank_rejected_field.dart';
import 'package:driver_app/features/profile/domain/entities/bank_verification_status.dart';
import 'package:driver_app/features/profile/domain/usecases/get_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_bank_details.dart';
import 'package:driver_app/features/profile/domain/usecases/upload_driver_passbook.dart';
import 'package:driver_app/features/profile/presentation/content/profile_strings.dart';
import 'package:driver_app/features/profile/presentation/controllers/bank_details_controller.dart';
import 'package:driver_app/features/profile/presentation/controllers/profile_load_phase.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../../fakes.dart';
import '../../fixtures.dart';

class _FakeImageRepository implements DocumentImageRepository {
  _FakeImageRepository(this.result);

  Either<Failure, PickedDocumentImage?> result;

  @override
  Future<Either<Failure, PickedDocumentImage?>> pickImage(
    ImagePickSource source,
  ) async =>
      result;
}

void main() {
  late FakeDriverProfileRepository repository;
  late BankDetailsController controller;

  setUp(() {
    repository = FakeDriverProfileRepository();
    controller = BankDetailsController(
      GetDriverBankDetails(repository),
      UpdateDriverBankDetails(repository),
      PickDocumentImageUseCase(
        _FakeImageRepository(
          const Right(
            PickedDocumentImage(
              path: '/tmp/passbook.jpg',
              name: 'passbook.jpg',
              sizeInBytes: 2048,
            ),
          ),
        ),
      ),
    );
  });

  tearDown(() => controller.dispose());

  test('load succeeds and seeds holder / IFSC for editing', () async {
    await controller.load();

    expect(controller.phase, ProfileLoadPhase.loaded);
    expect(controller.holderName, 'Ravi Kumar');
    expect(controller.ifsc, 'SBIN0001234');
    expect(controller.accountNumber, isEmpty);
    expect(repository.bankCalls, 1);
  });

  test('maps network failure to noInternet phase', () async {
    repository.bankResult = const Left(NetworkFailure());

    await controller.load();

    expect(controller.phase, ProfileLoadPhase.noInternet);
    expect(controller.details, isNull);
  });

  test('not found opens the add-bank form', () async {
    repository.bankResult = const Left(NotFoundFailure());

    await controller.load();

    expect(controller.phase, ProfileLoadPhase.loaded);
    expect(controller.isAdding, isTrue);
    expect(controller.details, isNull);
  });

  test('add mode saves passbook upload then creates the account', () async {
    repository.bankResult = const Left(NotFoundFailure());
    final addController = BankDetailsController(
      GetDriverBankDetails(repository),
      UpdateDriverBankDetails(repository),
      PickDocumentImageUseCase(
        _FakeImageRepository(
          const Right(
            PickedDocumentImage(
              path: '/tmp/passbook.jpg',
              name: 'passbook.jpg',
              sizeInBytes: 2048,
            ),
          ),
        ),
      ),
      uploadPassbook: UploadDriverPassbook(repository),
    );
    addTearDown(addController.dispose);

    await addController.load();
    expect(addController.canSaveAccount, isFalse);

    addController
      ..updateHolderName('Ravi Kumar')
      ..updateAccountNumber('123456789012')
      ..updateConfirmAccountNumber('123456789012')
      ..updateIfsc('SBIN0001234');
    expect(addController.canSaveAccount, isFalse);

    await addController.pickPassbook(ImagePickSource.gallery);
    expect(addController.canSaveAccount, isTrue);

    final failure = await addController.saveAccount();

    expect(failure, isNull);
    expect(repository.uploadPassbookCalls, 1);
    expect(repository.updateBankCalls, 1);
    expect(repository.lastBankUpdate?.accountHolderName, 'Ravi Kumar');
    expect(addController.isEditing, isFalse);
  });

  test('saveAccount requires matching account numbers', () async {
    repository.bankResult = Right(
      sampleBankDetails(verificationStatus: BankVerificationStatus.rejected),
    );
    await controller.load();
    controller.enterEditMode();
    controller
      ..updateHolderName('Ravi Kumar')
      ..updateAccountNumber('123456789012')
      ..updateConfirmAccountNumber('999999999999')
      ..updateIfsc('SBIN0001234');

    final failure = await controller.saveAccount();

    expect(failure, isA<ValidationFailure>());
    expect(repository.updateBankCalls, 0);
  });

  test('saveAccount succeeds and clears re-entered account fields', () async {
    repository.bankResult = Right(
      sampleBankDetails(verificationStatus: BankVerificationStatus.rejected),
    );
    await controller.load();
    controller.enterEditMode();
    controller
      ..updateHolderName('Ravi Kumar')
      ..updateAccountNumber('123456789012')
      ..updateConfirmAccountNumber('123456789012')
      ..updateIfsc('SBIN0001234');

    final failure = await controller.saveAccount();

    expect(failure, isNull);
    expect(repository.updateBankCalls, 1);
    expect(repository.lastBankUpdate?.accountNumber, '123456789012');
    expect(controller.accountNumber, isEmpty);
    expect(controller.confirmAccountNumber, isEmpty);
    expect(controller.isEditing, isFalse);
  });

  test('pickPassbook stores pending preview image when passbook is editable', () async {
    repository.bankResult = Right(
      sampleBankDetails(
        verificationStatus: BankVerificationStatus.rejected,
        rejectedFields: [BankRejectedField.passbook],
      ),
    );
    await controller.load();
    controller.enterEditMode();

    final failure = await controller.pickPassbook(ImagePickSource.gallery);

    expect(failure, isNull);
    expect(controller.pendingPassbook, isNotNull);
  });

  test('showUpdateCta is false and enterEditMode is ignored when bank details are clean', () async {
    await controller.load();

    expect(controller.isEditing, isFalse);
    expect(controller.showUpdateCta, isFalse);

    controller.enterEditMode();

    expect(controller.isEditing, isFalse);
  });

  test('showUpdateCta is true and enterEditMode switches to editing when bank details are rejected', () async {
    repository.bankResult = Right(
      sampleBankDetails(verificationStatus: BankVerificationStatus.rejected),
    );
    await controller.load();

    expect(controller.isEditing, isFalse);
    expect(controller.showUpdateCta, isTrue);

    controller.enterEditMode();

    expect(controller.isEditing, isTrue);
    expect(controller.showUpdateCta, isFalse);
  });

  test('showUpdateCta is true when passbook is rejected in rejectedFields', () async {
    repository.bankResult = Right(
      sampleBankDetails(
        verificationStatus: BankVerificationStatus.unknown,
        rejectedFields: [BankRejectedField.passbook],
      ),
    );
    await controller.load();

    expect(controller.showUpdateCta, isTrue);
  });

  test('showUpdateCta is true when passbookStatus is REJECTED', () async {
    repository.bankResult = Right(
      sampleBankDetails(
        verificationStatus: BankVerificationStatus.approved,
        passbookStatus: 'REJECTED',
      ),
    );
    await controller.load();

    expect(controller.showUpdateCta, isTrue);
  });

  test('savePassbookUnavailable explains API is not ready yet', () {
    expect(
      controller.savePassbookUnavailable()?.message,
      ProfileStrings.bankPassbookUpdateSoon,
    );
  });

  test('shows loading while request is in flight', () async {
    final gate = Completer<void>();
    repository.gate = () => gate.future;

    final future = controller.load();
    await Future<void>.delayed(Duration.zero);

    expect(controller.phase, ProfileLoadPhase.loading);

    gate.complete();
    await future;

    expect(controller.phase, ProfileLoadPhase.loaded);
  });

  test('refresh reloads sample bank details', () async {
    await controller.load();
    repository.bankResult = Right(
      sampleBankDetails(nullPassbook: true),
    );

    await controller.refresh();

    expect(controller.details?.passbookImageUrl, isNull);
    expect(repository.bankCalls, 2);
  });
}
