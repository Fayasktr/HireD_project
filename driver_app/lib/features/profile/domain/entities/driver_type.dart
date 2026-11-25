/// Payout classification from Prisma `DriverType` (FR-501).
enum DriverType {
  salaried,
  commission,
  outsourced;

  static DriverType? tryParse(Object? raw) {
    if (raw is! String) return null;
    return switch (raw.trim().toUpperCase()) {
      'SALARIED' => DriverType.salaried,
      'COMMISSION' => DriverType.commission,
      'OUTSOURCED' => DriverType.outsourced,
      _ => null,
    };
  }

  static DriverType fromApi(Object? raw) =>
      tryParse(raw) ?? DriverType.commission;
}
