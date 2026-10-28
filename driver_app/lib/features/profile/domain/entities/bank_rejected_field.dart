/// Field keys in `rejectedFields` / `fieldRejectionReasons` from bank GET.
///
/// API values: `ACCOUNT_HOLDER_NAME` | `ACCOUNT_NUMBER` | `IFSC_CODE` |
/// `PASSBOOK`.
enum BankRejectedField {
  accountHolderName,
  accountNumber,
  ifscCode,
  passbook;

  static BankRejectedField? fromApi(String? value) {
    switch ((value ?? '').toUpperCase()) {
      case 'ACCOUNT_HOLDER_NAME':
        return BankRejectedField.accountHolderName;
      case 'ACCOUNT_NUMBER':
        return BankRejectedField.accountNumber;
      case 'IFSC_CODE':
        return BankRejectedField.ifscCode;
      case 'PASSBOOK':
        return BankRejectedField.passbook;
      default:
        return null;
    }
  }

  String get apiValue => switch (this) {
        BankRejectedField.accountHolderName => 'ACCOUNT_HOLDER_NAME',
        BankRejectedField.accountNumber => 'ACCOUNT_NUMBER',
        BankRejectedField.ifscCode => 'IFSC_CODE',
        BankRejectedField.passbook => 'PASSBOOK',
      };
}
