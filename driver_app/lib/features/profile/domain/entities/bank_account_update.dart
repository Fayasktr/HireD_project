/// Payload for `PUT /driver/me/bank` (account fields only).
class BankAccountUpdate {
  const BankAccountUpdate({
    required this.accountHolderName,
    required this.accountNumber,
    required this.ifscCode,
  });

  final String accountHolderName;
  final String accountNumber;
  final String ifscCode;
}
