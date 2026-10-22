import 'package:driver_app/core/storage/token_manager.dart';

/// Reads the signed-in driver's access token. No driver id is involved.
abstract class WalletSessionReader {
  Future<String?> readAccessToken();
}

class TokenManagerWalletSessionReader implements WalletSessionReader {
  const TokenManagerWalletSessionReader(this._tokens);

  final TokenManager _tokens;

  @override
  Future<String?> readAccessToken() => _tokens.readAccessToken();
}
