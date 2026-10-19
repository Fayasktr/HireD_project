/// Shared input validators for form fields.
class Validator {
  Validator._();

  /// Validates that [value] is non-empty after trimming whitespace.
  static String? validateText(
    String? value, {
    String fieldName = 'This field',
  }) {
    if (value == null || value.trim().isEmpty) {
      return '$fieldName is required';
    }
    return null;
  }

  /// Validates a basic email address format.
  static String? validateEmail(String? value) {
    if (value == null || value.trim().isEmpty) {
      return 'Email is required';
    }

    final emailRegex = RegExp(
      r'^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$',
    );
    if (!emailRegex.hasMatch(value.trim())) {
      return 'Enter a valid email address';
    }
    return null;
  }

  /// Validates password presence and minimum length (8 characters).
  static String? validatePassword(String? value) {
    if (value == null || value.isEmpty) {
      return 'Password is required';
    }
    if (value.length < 8) {
      return 'Password must be at least 8 characters';
    }
    return null;
  }

  /// Validates an Indian mobile number (exactly 10 digits).
  /// Non-digit characters (e.g. spaces from formatting) are ignored.
  static String? validatePhone(String? phoneNumber) {
    if (phoneNumber == null || phoneNumber.trim().isEmpty) {
      return 'Phone number is required';
    }
    final digits = phoneNumber.replaceAll(RegExp(r'\D'), '');
    if (!RegExp(r'^[6-9]\d{9}$').hasMatch(digits)) {
      return 'Enter a valid 10-digit Indian mobile number';
    }
    return null;
  }

  /// Validates an Indian mobile number in the API's E.164 format.
  static String? validateInternationalPhone(String? phoneNumber) {
    if (phoneNumber == null || phoneNumber.trim().isEmpty) {
      return 'Phone number is required';
    }
    if (!RegExp(r'^\+91[6-9]\d{9}$').hasMatch(phoneNumber.trim())) {
      return 'Use an Indian mobile number, for example +919999999999';
    }
    return null;
  }
}
