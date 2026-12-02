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

/// OTP email delivery state in `closureProgress.emailRequestStatus`.
enum ClosureEmailStatus {
  notRequested('NOT_REQUESTED'),
  queued('QUEUED'),
  sent('SENT'),
  failed('FAILED'),
  expired('EXPIRED');

  const ClosureEmailStatus(this.apiValue);

  final String apiValue;

  static ClosureEmailStatus fromApi(Object? raw) {
    if (raw is! String) return ClosureEmailStatus.notRequested;
    switch (raw.trim().toUpperCase()) {
      case 'QUEUED':
      case 'PENDING':
        return ClosureEmailStatus.queued;
      case 'SENT':
      case 'DELIVERED':
        return ClosureEmailStatus.sent;
      case 'FAILED':
      case 'ERROR':
        return ClosureEmailStatus.failed;
      case 'EXPIRED':
        return ClosureEmailStatus.expired;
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
  });

  final int savedExpenseCount;
  final bool zeroExpensesConfirmed;
  final bool closureEvidenceSubmitted;
  final bool otpRequired;
  final ClosureEmailStatus emailRequestStatus;
  final ClosureNextStep nextStep;

  bool get expensesUnlocked =>
      savedExpenseCount > 0 ||
      zeroExpensesConfirmed ||
      nextStep != ClosureNextStep.expenses;

  bool get canResumeAtOtp =>
      nextStep == ClosureNextStep.requestOtp ||
      nextStep == ClosureNextStep.enterOtp;

  bool get isReadyToClose => nextStep == ClosureNextStep.readyToClose;

  factory ClosureProgress.fromJson(Map<String, dynamic> json) {
    final rawCount = json['savedExpenseCount'];
    final count = rawCount is int
        ? rawCount
        : (rawCount is num ? rawCount.toInt() : int.tryParse('$rawCount') ?? 0);
    return ClosureProgress(
      savedExpenseCount: count < 0 ? 0 : count,
      zeroExpensesConfirmed: json['zeroExpensesConfirmed'] as bool? ?? false,
      closureEvidenceSubmitted:
          json['closureEvidenceSubmitted'] as bool? ?? false,
      otpRequired: json['otpRequired'] as bool? ?? true,
      emailRequestStatus: ClosureEmailStatus.fromApi(
        json['emailRequestStatus'] ?? json['otpEmailStatus'],
      ),
      nextStep: ClosureNextStep.fromApi(json['nextStep']),
    );
  }

  Map<String, dynamic> toJson() => {
        'savedExpenseCount': savedExpenseCount,
        'zeroExpensesConfirmed': zeroExpensesConfirmed,
        'closureEvidenceSubmitted': closureEvidenceSubmitted,
        'otpRequired': otpRequired,
        'emailRequestStatus': emailRequestStatus.apiValue,
        'nextStep': nextStep.apiValue,
      };
}
