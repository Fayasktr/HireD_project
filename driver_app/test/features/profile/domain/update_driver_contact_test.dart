import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/profile/domain/usecases/update_driver_contact.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:fpdart/fpdart.dart';

import '../fakes.dart';

void main() {
  late FakeDriverProfileRepository repository;
  late UpdateDriverContact usecase;

  setUp(() {
    repository = FakeDriverProfileRepository();
    usecase = UpdateDriverContact(repository);
  });

  group('UpdateDriverContact.sendEmailOtp', () {
    test('rejects unchanged email unless allowUnchanged is true', () async {
      final blocked = await usecase.sendEmailOtp(
        'anjali@example.com',
        currentEmail: 'anjali@example.com',
      );

      expect(blocked.isLeft(), isTrue);
      blocked.fold(
        (f) => expect(f, isA<ValidationFailure>()),
        (_) => fail('expected Left'),
      );
      expect(repository.sendEmailOtpCalls, 0);

      final allowed = await usecase.sendEmailOtp(
        'anjali@example.com',
        currentEmail: 'anjali@example.com',
        allowUnchanged: true,
      );

      expect(allowed, const Right(unit));
      expect(repository.sendEmailOtpCalls, 1);
    });

    test('rejects invalid email before calling repository', () async {
      final result = await usecase.sendEmailOtp('not-an-email');

      expect(result.isLeft(), isTrue);
      expect(repository.sendEmailOtpCalls, 0);
    });

    test('surfaces repository conflict failures', () async {
      repository.sendEmailOtpResult =
          const Left(ConflictFailure('A driver with this email already exists'));

      final result = await usecase.sendEmailOtp('taken@example.com');

      expect(
        result,
        const Left(ConflictFailure('A driver with this email already exists')),
      );
    });
  });

  group('UpdateDriverContact.verifyEmailOtp', () {
    test('rejects short OTP', () async {
      final result = await usecase.verifyEmailOtp(
        email: 'anjali@example.com',
        otp: '12',
      );

      expect(result.isLeft(), isTrue);
      expect(repository.verifyEmailOtpCalls, 0);
    });

    test('surfaces invalid OTP conflict from repository', () async {
      repository.verifyEmailOtpResult =
          const Left(ConflictFailure('Invalid or expired email OTP'));

      final result = await usecase.verifyEmailOtp(
        email: 'anjali@example.com',
        otp: '000000',
      );

      expect(
        result,
        const Left(ConflictFailure('Invalid or expired email OTP')),
      );
      expect(repository.verifyEmailOtpCalls, 1);
    });
  });
}
