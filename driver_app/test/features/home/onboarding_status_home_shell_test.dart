import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_summary_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/driver_document_type.dart';
import 'package:flutter_test/flutter_test.dart';

OnboardingStatus _status({
  required OnboardingDriverStatus lifecycle,
  OnboardingSummaryStatus summary = OnboardingSummaryStatus.pending,
  String? nextStep,
  List<DocumentChecklistItem> documents = const [],
}) {
  return OnboardingStatus(
    driverId: 'driver-123',
    name: 'Driver Name',
    summaryStatus: summary,
    status: lifecycle,
    nextStep: nextStep,
    documents: documents,
  );
}

DocumentChecklistItem _doc(
  DriverDocumentType type,
  String side,
  DocumentChecklistStatus status,
) {
  return DocumentChecklistItem(
    documentType: type,
    side: side,
    status: status,
  );
}

void main() {
  test('rejected onboarding stays on home shell', () {
    final status = _status(
      lifecycle: OnboardingDriverStatus.rejected,
      summary: OnboardingSummaryStatus.rejected,
      nextStep: 'UNDER_REVIEW',
      documents: [
        _doc(DriverDocumentType.pan, 'SINGLE', DocumentChecklistStatus.rejected),
        _doc(
          DriverDocumentType.aadhaar,
          'FRONT',
          DocumentChecklistStatus.approved,
        ),
      ],
    );

    expect(status.shouldShowHomeShell, isTrue);
    expect(status.isRejected, isTrue);
  });

  test('pending review stays on home shell', () {
    final status = _status(
      lifecycle: OnboardingDriverStatus.pendingReview,
      nextStep: 'UNDER_REVIEW',
    );

    expect(status.shouldShowHomeShell, isTrue);
  });

  test('active / approved stays on home shell', () {
    final status = _status(
      lifecycle: OnboardingDriverStatus.approved,
      summary: OnboardingSummaryStatus.approved,
      nextStep: 'COMPLETE',
    );

    expect(status.shouldShowHomeShell, isTrue);
  });

  test('pending onboarding with upload step does not use home shell', () {
    final status = _status(
      lifecycle: OnboardingDriverStatus.pendingOnboarding,
      nextStep: 'UPLOAD_DOCUMENTS',
      documents: [
        _doc(DriverDocumentType.pcc, 'SINGLE', DocumentChecklistStatus.missing),
      ],
    );

    expect(status.shouldShowHomeShell, isFalse);
  });
}
