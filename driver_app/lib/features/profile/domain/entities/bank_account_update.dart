/// Payload for `PUT /driver/me/bank` (account fields only).
///
/// Null fields are omitted from the request body so rejection updates can
/// send only editable rejected fields (full account number is never returned).
class BankAccountUpdate {
  const BankAccountUpdate({
    this.accountHolderName,
    this.accountNumber,
    this.ifscCode,
  });

  final String? accountHolderName;
  final String? accountNumber;
  final String? ifscCode;

  bool get hasAnyField =>
      (accountHolderName != null && accountHolderName!.trim().isNotEmpty) ||
      (accountNumber != null && accountNumber!.trim().isNotEmpty) ||
      (ifscCode != null && ifscCode!.trim().isNotEmpty);

  Map<String, String> toJsonBody() {
    final body = <String, String>{};
    final holder = accountHolderName?.trim();
    if (holder != null && holder.isNotEmpty) {
      body['accountHolderName'] = holder;
    }
    final account = accountNumber?.trim();
    if (account != null && account.isNotEmpty) {
      body['accountNumber'] = account;
    }
    final ifsc = ifscCode?.trim().toUpperCase();
    if (ifsc != null && ifsc.isNotEmpty) {
      body['ifscCode'] = ifsc;
    }
    return body;
  }
}
