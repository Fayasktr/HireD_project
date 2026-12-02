import 'package:driver_app/core/storage/token_manager.dart';

/// Reads the signed-in driver's access token.
abstract class NotificationsSessionReader {
  Future<String?> readAccessToken();
}

class TokenManagerNotificationsSessionReader
    implements NotificationsSessionReader {
  const TokenManagerNotificationsSessionReader(this._tokens);

  final TokenManager _tokens;

  @override
  Future<String?> readAccessToken() => _tokens.readAccessToken();
}
