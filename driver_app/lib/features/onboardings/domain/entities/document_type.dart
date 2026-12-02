/// Which side of a document an image belongs to.
enum DocumentSide { front, back }

/// Documents a driver must provide during onboarding, in flow order.
enum DocumentType {
  drivingLicence(sides: [DocumentSide.front, DocumentSide.back]),
  aadhaar(sides: [DocumentSide.front, DocumentSide.back]),
  pan(sides: [DocumentSide.front]),
  policeClearance(sides: [DocumentSide.front]);

  const DocumentType({required this.sides});

  /// Sides that must each have an image before the document is complete.
  final List<DocumentSide> sides;

  /// 1-based position in the full onboarding flow (after OTP / profile /
  /// address / vehicle, steps 1–4, and the document info + consent screen
  /// at step 5). Driving licence is step 6; bank details is step 10 (last).
  int get step => index + 6;

  /// Document that follows this one, or `null` for the last document.
  DocumentType? get next =>
      index + 1 < DocumentType.values.length ? DocumentType.values[index + 1] : null;
}
