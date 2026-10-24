/// Whether the OTP input is complete enough to enable Verify (rule 12).
class TripOtpValidator {
  const TripOtpValidator();

  static const int requiredLength = 6;

  /// Returns true only when [otp] is exactly 6 digits.
  bool canSubmit(String otp) {
    if (otp.length != requiredLength) return false;
    return RegExp(r'^\d{6}$').hasMatch(otp);
  }
}
