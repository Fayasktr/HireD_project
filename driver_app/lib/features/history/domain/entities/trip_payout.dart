/// Payout for a terminal trip. Amount is rupees from the API (never computed).
enum PayoutStatus {
  credited,
  none,
  decidedByAdmin,
}

class TripPayout {
  const TripPayout({
    required this.amountRupees,
    required this.status,
    this.creditedAt,
  });

  final int amountRupees;
  final PayoutStatus status;
  final DateTime? creditedAt;
}
