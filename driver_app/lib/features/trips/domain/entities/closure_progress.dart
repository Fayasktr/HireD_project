/// Next resumable step reported by `GET /api/v1/driver/trips` (`closureProgress.nextStep`).
enum ClosureNextStep {
  expenses('EXPENSES'),
  closureEvidence('CLOSURE_EVIDENCE'),
  requestOtp('REQUEST_OTP'),
  enterOtp('ENTER_OTP'),
  readyToClose('READY_TO_CLOSE');

  const ClosureNextStep(this.apiValue);

  final String apiValue;

  static ClosureNextStep fromApi(Object? raw) {
    if (raw is! String) return ClosureNextStep.expenses;
    switch (raw.trim().toUpperCase()) {
      case 'CLOSURE_EVIDENCE':
        return ClosureNextStep.closureEvidence;
      case 'REQUEST_OTP':
        return ClosureNextStep.requestOtp;
      case 'ENTER_OTP':
        return ClosureNextStep.enterOtp;
      case 'READY_TO_CLOSE':
        return ClosureNextStep.readyToClose;
      case 'EXPENSES':
      default:
        return ClosureNextStep.expenses;
    }
  }
}

/// OTP email delivery state in `closureProgress.emailStatus`.
///
/// Backend wire values: `PENDING`, `SENDING`, `ACCEPTED`, `FAILED`,
/// `UNCERTAIN`, `EXPIRED`, `NOT_REQUESTED`, `UNAVAILABLE`, `NOT_REQUIRED`.
/// `UNCERTAIN` maps to [queued] (delivery may still land; driver may retry).
enum ClosureEmailStatus {
  notRequested('NOT_REQUESTED'),
  queued('QUEUED'),
  sent('SENT'),
  failed('FAILED'),
  expired('EXPIRED'),
  unavailable('UNAVAILABLE'),
  notRequired('NOT_REQUIRED');

  const ClosureEmailStatus(this.apiValue);

  final String apiValue;

  static ClosureEmailStatus fromApi(Object? raw) {
    if (raw is! String) return ClosureEmailStatus.notRequested;
    switch (raw.trim().toUpperCase()) {
      case 'QUEUED':
      case 'PENDING':
      case 'SENDING':
      case 'UNCERTAIN':
        return ClosureEmailStatus.queued;
      case 'SENT':
      case 'DELIVERED':
      case 'ACCEPTED':
        return ClosureEmailStatus.sent;
      case 'FAILED':
      case 'ERROR':
        return ClosureEmailStatus.failed;
      case 'EXPIRED':
        return ClosureEmailStatus.expired;
      case 'UNAVAILABLE':
        return ClosureEmailStatus.unavailable;
      case 'NOT_REQUIRED':
        return ClosureEmailStatus.notRequired;
      case 'NOT_REQUESTED':
      default:
        return ClosureEmailStatus.notRequested;
    }
  }
}

/// Backend-persisted closure progress for resuming an ongoing trip after restart.
class ClosureProgress {
  const ClosureProgress({
    this.savedExpenseCount = 0,
    this.zeroExpensesConfirmed = false,
    this.closureEvidenceSubmitted = false,
    this.otpRequired = true,
    this.emailRequestStatus = ClosureEmailStatus.notRequested,
    this.nextStep = ClosureNextStep.expenses,
    this.emailLinkExpiresAt,
  });

  final int savedExpenseCount;
  final bool zeroExpensesConfirmed;
  final bool closureEvidenceSubmitted;
  final bool otpRequired;
  final ClosureEmailStatus emailRequestStatus;
  final ClosureNextStep nextStep;

  /// Backend `emailLinkExpiresAt` (ISO-8601 UTC), null when unavailable.
  final DateTime? emailLinkExpiresAt;

  bool get expensesUnlocked =>
      savedExpenseCount > 0 ||
      zeroExpensesConfirmed ||
      nextStep != ClosureNextStep.expenses;

  bool get canResumeAtOtp =>
      nextStep == ClosureNextStep.requestOtp ||
      nextStep == ClosureNextStep.enterOtp;

  bool get isReadyToClose => nextStep == ClosureNextStep.readyToClose;

  factory ClosureProgress.fromJson(Map<String, dynamic> json) {
    // Backend keys first; legacy app-invented keys kept as aliases.
    final rawCount = json['expenseCount'] ?? json['savedExpenseCount'];
    final count = rawCount is int
        ? rawCount
        : (rawCount is num ? rawCount.toInt() : int.tryParse('$rawCount') ?? 0);
    final rawExpires = json['emailLinkExpiresAt'];
    return ClosureProgress(
      savedExpenseCount: count < 0 ? 0 : count,
      zeroExpensesConfirmed: json['zeroExpensesConfirmed'] as bool? ?? false,
      closureEvidenceSubmitted:
          json['evidenceSubmitted'] as bool? ??
          json['closureEvidenceSubmitted'] as bool? ??
          false,
      otpRequired: json['otpRequired'] as bool? ?? true,
      emailRequestStatus: ClosureEmailStatus.fromApi(
        json['emailStatus'] ??
            json['emailRequestStatus'] ??
            json['otpEmailStatus'],
      ),
      nextStep: ClosureNextStep.fromApi(json['nextStep']),
      emailLinkExpiresAt: rawExpires is String && rawExpires.isNotEmpty
          ? DateTime.tryParse(rawExpires)?.toUtc()
          : null,
    );
  }

  Map<String, dynamic> toJson() => {
        'expenseCount': savedExpenseCount,
        'zeroExpensesConfirmed': zeroExpensesConfirmed,
        'evidenceSubmitted': closureEvidenceSubmitted,
        'otpRequired': otpRequired,
        'emailStatus': emailRequestStatus.apiValue,
        'emailLinkExpiresAt': emailLinkExpiresAt?.toIso8601String(),
        'nextStep': nextStep.apiValue,
      };
}
