/// Central place for Driver Wallet HTTP paths.
///
/// Change a path here when the backend renames a route — nowhere else.
class WalletEndpointManager {
  WalletEndpointManager._();

  static const String _base = '/driver/wallet';

  /// `GET /api/v1/driver/wallet/earnings`
  static const String getEarningsApiEndpoint = '$_base/earnings';

  /// `GET /api/v1/driver/wallet/transactions` (current IST month)
  static const String getTransactionsApiEndpoint = '$_base/transactions';

  /// `GET /api/v1/driver/wallet/transactions/range`
  static const String getTransactionsRangeApiEndpoint =
      '$_base/transactions/range';
}
