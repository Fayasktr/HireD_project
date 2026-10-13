/// Reads the signed-in driver's access token. No driver id is involved.
abstract class WalletSessionReader {
  Future<String?> readAccessToken();
}
