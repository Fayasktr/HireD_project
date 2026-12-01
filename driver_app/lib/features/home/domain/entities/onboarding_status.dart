import 'package:driver_app/features/home/domain/entities/document_checklist_item.dart';
import 'package:driver_app/features/home/domain/entities/document_checklist_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_driver_status.dart';
import 'package:driver_app/features/home/domain/entities/onboarding_summary_status.dart';
import 'package:driver_app/features/onboardings/domain/entities/operating_location.dart';
import 'package:driver_app/features/onboardings/domain/entities/vehicle_details.dart';

/// Full payload of `GET /driver-onboarding/status`.
class OnboardingStatus {
  const OnboardingStatus({
    required this.driverId,
    required this.summaryStatus,
    required this.status,
    required this.nextStep,
    required this.documents,
    this.name,
    this.message,
    this.location,
    this.vehicle,
    this.addressCompleted = false,
    this.accessToken,
    this.refreshToken,
  });

  /// Top-level result summary: PENDING / REJECTED / APPROVED / SUSPENDED.
  final OnboardingSummaryStatus summaryStatus;

  /// Optional API message shown on the verification screen.
  final String? message;

  final String driverId;

  /// Display name from `data.name`.
  final String? name;

  /// Name for greeting UI; falls back when API omits it.
  String get displayName {
    final value = name?.trim();
    if (value == null || value.isEmpty) return 'Driver';
    return value;
  }

  /// Detailed lifecycle in `data.status` (e.g. PENDING_ONBOARDING, ACTIVE).
  final OnboardingDriverStatus status;
  final String? nextStep;
  final OperatingLocation? location;
  final VehicleDetails? vehicle;

  /// From `GET /driver-onboarding/status` — residential address saved.
  final bool addressCompleted;

  final List<DocumentChecklistItem> documents;

  /// Present only on the first activation response when onboarding is approved.
  final String? accessToken;
  final String? refreshToken;

  bool get hasSessionTokens =>
      accessToken != null &&
      accessToken!.isNotEmpty &&
      refreshToken != null &&
      refreshToken!.isNotEmpty;

  bool get hasRejectedDocuments => documents.any(
        (d) => d.status == DocumentChecklistStatus.rejected,
      );

  List<DocumentChecklistItem> get rejectedDocuments => documents
      .where((d) => d.status == DocumentChecklistStatus.rejected)
      .toList();

  bool get isRejected =>
      summaryStatus == OnboardingSummaryStatus.rejected ||
      status == OnboardingDriverStatus.rejected ||
      hasRejectedDocuments;

  bool get isApproved =>
      summaryStatus == OnboardingSummaryStatus.approved ||
      status == OnboardingDriverStatus.approved;

  bool get isSuspended =>
      summaryStatus == OnboardingSummaryStatus.suspended ||
      status == OnboardingDriverStatus.suspended;

  bool get documentsSubmitted => documents.every(
        (d) =>
            d.status != DocumentChecklistStatus.missing &&
            d.status != DocumentChecklistStatus.pendingUpload,
      );

  /// Submitted for review (or later) — home shell, not document upload flow.
  bool get shouldShowHomeShell {
    if (isApproved || isRejected || isSuspended) return true;
    if (status == OnboardingDriverStatus.pendingReview) return true;
    final next = (nextStep ?? '').toUpperCase();
    return next.contains('UNDER_REVIEW') || next == 'COMPLETE';
  }

  String get displayTitle {
    if (isSuspended) return OnboardingDriverStatus.suspended.title;
    if (isApproved) return OnboardingDriverStatus.approved.title;
    if (isRejected) return OnboardingDriverStatus.rejected.title;
    return status.title;
  }

  String get displaySubtitle {
    final apiMessage = message?.trim();
    if (apiMessage != null && apiMessage.isNotEmpty) return apiMessage;
    if (isSuspended) return OnboardingDriverStatus.suspended.subtitle;
    if (isApproved) return OnboardingDriverStatus.approved.subtitle;
    if (isRejected) return OnboardingDriverStatus.rejected.subtitle;
    return status.subtitle;
  }
}
