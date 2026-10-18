/// Transport-level OTP rejection from any trip remote data source.
class WrongOtpException implements Exception {
  const WrongOtpException([this.message = 'Wrong OTP']);

  final String message;

  @override
  String toString() => message;
}
