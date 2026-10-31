import 'package:driver_app/features/profile/domain/entities/bank_rejected_field.dart';
import 'package:driver_app/features/profile/domain/entities/bank_verification_status.dart';
import 'package:driver_app/features/profile/domain/entities/driver_bank_details.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  group('DriverBankDetails.canUpdate', () {
    test('is false when status is approved and no fields rejected', () {
      const details = DriverBankDetails(
        accountHolderName: 'Bharath OS',
        accountNumberMasked: 'XXXXXXXX3412',
        ifscCode: 'SBIN0001234',
        verificationStatus: BankVerificationStatus.approved,
      );

      expect(details.isBankRejected, isFalse);
      expect(details.isPassbookRejected, isFalse);
      expect(details.canUpdate, isFalse);
    });

    test('is false when status is pendingReview, underReview, or unknown and clean', () {
      for (final status in [
        BankVerificationStatus.pendingReview,
        BankVerificationStatus.underReview,
        BankVerificationStatus.unknown,
      ]) {
        final details = DriverBankDetails(
          accountHolderName: 'Bharath OS',
          accountNumberMasked: 'XXXXXXXX3412',
          ifscCode: 'SBIN0001234',
          verificationStatus: status,
        );

        expect(details.isBankRejected, isFalse);
        expect(details.isPassbookRejected, isFalse);
        expect(details.canUpdate, isFalse);
      }
    });

    test('is true when bank details verificationStatus is rejected', () {
      const details = DriverBankDetails(
        accountHolderName: 'Bharath OS',
        accountNumberMasked: 'XXXXXXXX3412',
        ifscCode: 'SBIN0001234',
        verificationStatus: BankVerificationStatus.rejected,
        rejectionReason: 'Account details mismatch',
      );

      expect(details.isBankRejected, isTrue);
      expect(details.canUpdate, isTrue);
    });

    test('is true when passbook is in rejectedFields', () {
      const details = DriverBankDetails(
        accountHolderName: 'Bharath OS',
        accountNumberMasked: 'XXXXXXXX3412',
        ifscCode: 'SBIN0001234',
        verificationStatus: BankVerificationStatus.unknown,
        rejectedFields: [BankRejectedField.passbook],
      );

      expect(details.isPassbookRejected, isTrue);
      expect(details.canUpdate, isTrue);
    });

    test('is true when passbookStatus string is REJECTED', () {
      const details = DriverBankDetails(
        accountHolderName: 'Bharath OS',
        accountNumberMasked: 'XXXXXXXX3412',
        ifscCode: 'SBIN0001234',
        verificationStatus: BankVerificationStatus.unknown,
        passbookStatus: 'REJECTED',
      );

      expect(details.isPassbookRejected, isTrue);
      expect(details.canUpdate, isTrue);
    });

    test('is true when any individual bank field is rejected', () {
      const details = DriverBankDetails(
        accountHolderName: 'Bharath OS',
        accountNumberMasked: 'XXXXXXXX3412',
        ifscCode: 'SBIN0001234',
        verificationStatus: BankVerificationStatus.unknown,
        rejectedFields: [BankRejectedField.accountNumber],
      );

      expect(details.isFieldRejected(BankRejectedField.accountNumber), isTrue);
      expect(details.canUpdate, isTrue);
    });
  });
}
