import 'package:driver_app/core/error/failures.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_remote_datasource.dart';
import 'package:driver_app/features/earnings/data/datasources/wallet_session_reader.dart';
import 'package:driver_app/features/earnings/data/models/wallet_earnings_response_model.dart';
import 'package:driver_app/features/earnings/data/models/wallet_transactions_response_model.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_driver_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_entry_type.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_ledger_direction.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_salary_info.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_snapshot.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_summary.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_transaction.dart';
import 'package:driver_app/features/earnings/domain/entities/wallet_trip_payout.dart';
import 'package:driver_app/features/earnings/domain/repositories/wallet_repository.dart';
import 'package:fpdart/fpdart.dart';

const istOffset = Duration(hours: 5, minutes: 30);

const zeroSummary = WalletSummary(
  totalEarnedRupees: 0,
  monthEarningsRupees: 0,
  lastCreditedAtUtc: null,
);

final octoberCreditAt = DateTime.utc(2026, 10, 13, 5, 56);

final octoberSummary = WalletSummary(
  totalEarnedRupees: 48750,
  monthEarningsRupees: 4105,
  lastCreditedAtUtc: octoberCreditAt,
  driverType: WalletDriverType.commission,
);

final octoberCredit = WalletTransaction(
  tripCode: 'HD-1024',
  routeLabel: 'Marine Drive → Infopark',
  creditedAtUtc: octoberCreditAt,
  amountRupees: 855,
  balanceAfterRupees: 4105,
  payout: const WalletTripPayout(
    chartAmountRupees: 855,
    applicablePercent: 100,
    creditedAmountRupees: 855,
    holdStatus: 'NONE',
  ),
);

final salariedSummary = WalletSummary(
  totalEarnedRupees: 125000,
  monthEarningsRupees: 4625,
  lastCreditedAtUtc: octoberCreditAt,
  driverType: WalletDriverType.salaried,
  monthSalaryRupees: 25000,
  monthSalaryPercentEarningsRupees: 4625,
  monthTotalCompensationRupees: 29625,
  lifetimeTripEarningsRupees: 125000,
  salary: const WalletSalaryInfo(
    monthlySalaryRupees: 25000,
    salaryPayoutPercent: 25,
    isInformationalOnly: true,
    payrollMonth: '2026-11',
    status: WalletSalaryStatus.accrued,
  ),
);

final salaryAccrual = WalletTransaction(
  id: 'sal-nov',
  entryType: WalletEntryType.salaryAccrual,
  direction: WalletLedgerDirection.credit,
  tripCode: '',
  routeLabel: '',
  title: 'November salary',
  creditedAtUtc: DateTime.utc(2026, 10, 31, 18, 30),
  amountRupees: 25000,
  balanceAfterRupees: 4625,
  affectsWalletBalance: false,
);

final salariedTripCredit = WalletTransaction(
  id: 'txn-trip-1',
  entryType: WalletEntryType.tripEarning,
  direction: WalletLedgerDirection.credit,
  tripCode: 'HD-VC-3368',
  routeLabel: 'Marine Drive → Infopark',
  creditedAtUtc: DateTime.utc(2026, 11, 10, 10),
  amountRupees: 463,
  balanceAfterRupees: 1463,
  affectsWalletBalance: true,
  payout: const WalletTripPayout(
    chartAmountRupees: 1850,
    applicablePercent: 25,
    creditedAmountRupees: 463,
    holdStatus: 'NONE',
  ),
);

final heldTripCredit = WalletTransaction(
  id: 'snap-held',
  entryType: WalletEntryType.tripEarning,
  direction: WalletLedgerDirection.credit,
  tripCode: 'HD-VC-3370',
  routeLabel: 'Aluva → Kochi',
  creditedAtUtc: DateTime.utc(2026, 11, 12, 10),
  amountRupees: 500,
  balanceAfterRupees: 1463,
  affectsWalletBalance: false,
  payout: const WalletTripPayout(
    chartAmountRupees: 2000,
    applicablePercent: 25,
    creditedAmountRupees: 0,
    isAfterEightPm: true,
    holdStatus: 'PENDING_REVIEW',
  ),
);

final payoutDebit = WalletTransaction(
  id: 'txn-payout-1',
  entryType: WalletEntryType.payout,
  direction: WalletLedgerDirection.debit,
  tripCode: '',
  routeLabel: '',
  title: 'Driver payout settlement',
  creditedAtUtc: DateTime.utc(2026, 11, 15, 10),
  amountRupees: 500,
  balanceAfterRupees: 963,
  affectsWalletBalance: true,
);

final outsourcedSummary = WalletSummary(
  totalEarnedRupees: 750,
  monthEarningsRupees: 750,
  lastCreditedAtUtc: DateTime.utc(2026, 11, 11, 10),
  driverType: WalletDriverType.outsourced,
  monthTotalCompensationRupees: 750,
  lifetimeTripEarningsRupees: 750,
);

final outsourcedTripCredit = WalletTransaction(
  id: 'txn-out-1',
  entryType: WalletEntryType.tripEarning,
  direction: WalletLedgerDirection.credit,
  tripCode: 'HD-OUT-1',
  routeLabel: 'A → B',
  creditedAtUtc: DateTime.utc(2026, 11, 11, 10),
  amountRupees: 750,
  balanceAfterRupees: 750,
  payout: const WalletTripPayout(
    creditedAmountRupees: 750,
    outsourcedShareRupees: 750,
    holdStatus: 'NONE',
  ),
);

final octoberSnapshot = WalletSnapshot(
  summary: octoberSummary,
  transactions: [octoberCredit],
);

final salariedSnapshot = WalletSnapshot(
  summary: salariedSummary,
  transactions: [payoutDebit, heldTripCredit, salariedTripCredit, salaryAccrual],
);

final emptyOctoberSnapshot = WalletSnapshot(
  summary: octoberSummary,
  transactions: const [],
);

const zeroSnapshot = WalletSnapshot(summary: zeroSummary, transactions: []);

/// Phase 2 earnings JSON matching the API doc (SALARIED).
Map<String, dynamic> salariedEarningsApiJson() => {
      'success': true,
      'message': 'Wallet earnings loaded',
      'data': {
        'driverId': '3a15a7da-3dc1-4772-b218-150e6376fc88',
        'driverType': 'SALARIED',
        'driverSubtype': null,
        'totalEarned': 125000,
        'monthEarnings': 4625.5,
        'lastCreditedAt': '2026-11-22T14:30:00.000Z',
        'monthTripEarnings': 4625.5,
        'monthSalaryAmount': 25000,
        'monthSalaryPercentEarnings': 4625.5,
        'monthTotalCompensation': 29625.5,
        'lifetimeTripEarnings': 125000,
        'salary': {
          'monthlySalary': 25000,
          'salaryPayoutPercent': 25,
          'isInformationalOnly': true,
          'payrollMonth': '2026-11',
          'status': 'ACCRUED',
        },
      },
    };

/// Phase 2 earnings JSON matching the API doc (COMMISSION).
Map<String, dynamic> commissionEarningsApiJson() => {
      'success': true,
      'message': 'Wallet earnings loaded',
      'data': {
        'driverId': '3a15a7da-3dc1-4772-b218-150e6376fc88',
        'driverType': 'COMMISSION',
        'driverSubtype': null,
        'totalEarned': 18500,
        'monthEarnings': 1850,
        'lastCreditedAt': '2026-11-22T14:30:00.000Z',
        'monthTripEarnings': 1850,
        'monthSalaryAmount': 0,
        'monthSalaryPercentEarnings': 0,
        'monthTotalCompensation': 1850,
        'lifetimeTripEarnings': 18500,
        'salary': null,
      },
    };

/// Phase 2 transactions JSON matching the API doc salaried sample.
Map<String, dynamic> salariedTransactionsApiJson() => {
      'success': true,
      'message': 'Wallet transactions loaded',
      'totalEarned': 1462.5,
      'monthEarnings': 462.5,
      'lastCreditedAt': '2026-11-10T10:00:00.000Z',
      'data': {
        'driverId': '3a15a7da-3dc1-4772-b218-150e6376fc88',
        'driverType': 'SALARIED',
        'driverSubtype': null,
        'totalEarned': 1462.5,
        'monthEarnings': 462.5,
        'lastCreditedAt': '2026-11-10T10:00:00.000Z',
        'monthTripEarnings': 462.5,
        'monthSalaryAmount': 25000,
        'monthSalaryPercentEarnings': 462.5,
        'monthTotalCompensation': 25462.5,
        'lifetimeTripEarnings': 1462.5,
        'salary': {
          'monthlySalary': 25000,
          'salaryPayoutPercent': 25,
          'isInformationalOnly': true,
          'payrollMonth': '2026-11',
          'status': 'ACCRUED',
        },
        'transactions': [
          {
            'id': 'txn-payout-1',
            'entryType': 'PAYOUT',
            'direction': 'DEBIT',
            'tripCode': null,
            'route': null,
            'title': 'Driver payout settlement',
            'creditedAt': '2026-11-15T10:00:00.000Z',
            'amount': 500,
            'balanceAfter': 962.5,
            'affectsWalletBalance': true,
            'driverType': 'SALARIED',
            'payout': null,
          },
          {
            'id': 'snap-held',
            'entryType': 'TRIP_EARNING',
            'direction': 'CREDIT',
            'tripCode': 'HD-VC-3370',
            'route': 'Aluva → Kochi',
            'title': null,
            'creditedAt': '2026-11-12T10:00:00.000Z',
            'amount': 500,
            'balanceAfter': 1462.5,
            'affectsWalletBalance': false,
            'driverType': 'SALARIED',
            'payout': {
              'chartAmount': 2000,
              'applicablePercent': 25,
              'creditedAmount': 0,
              'outsourcedShare': null,
              'isAfterEightPm': true,
              'holdStatus': 'PENDING_REVIEW',
              'tripPayoutSnapshotId': 'snap-held',
            },
          },
          {
            'id': 'txn-trip-1',
            'entryType': 'TRIP_EARNING',
            'direction': 'CREDIT',
            'tripCode': 'HD-VC-3368',
            'route': 'Marine Drive → Infopark',
            'title': null,
            'creditedAt': '2026-11-10T10:00:00.000Z',
            'amount': 462.5,
            'balanceAfter': 1462.5,
            'affectsWalletBalance': true,
            'driverType': 'SALARIED',
            'payout': {
              'chartAmount': 1850,
              'applicablePercent': 25,
              'creditedAmount': 462.5,
              'outsourcedShare': null,
              'isAfterEightPm': false,
              'holdStatus': 'NONE',
              'tripPayoutSnapshotId': 'snap-1',
            },
          },
          {
            'id': 'sal-nov',
            'entryType': 'SALARY_ACCRUAL',
            'direction': 'CREDIT',
            'tripCode': null,
            'route': null,
            'title': 'November salary',
            'creditedAt': '2026-10-31T18:30:00.000Z',
            'amount': 25000,
            'balanceAfter': 1000,
            'affectsWalletBalance': false,
            'driverType': 'SALARIED',
            'payout': null,
          },
        ],
      },
    };

class FakeWalletRepository implements WalletRepository {
  Either<Failure, WalletSummary> earningsResult = Right(octoberSummary);
  Either<Failure, List<WalletTransaction>> monthTransactionsResult = Right([
    octoberCredit,
  ]);
  /// Default matches month credits so all-time home loads work in unit tests.
  Either<Failure, List<WalletTransaction>> rangeTransactionsResult = Right([
    octoberCredit,
  ]);

  /// Optional per-range override. Falls back to [rangeTransactionsResult].
  Either<Failure, List<WalletTransaction>> Function(
    DateTime fromUtc,
    DateTime toUtc,
  )?
  rangeResultFor;

  int earningsCalls = 0;
  int monthTransactionCalls = 0;
  int rangeCalls = 0;
  DateTime? fromUtc;
  DateTime? toUtc;
  final rangeCallWindows = <({DateTime fromUtc, DateTime toUtc})>[];
  Future<void> Function()? gate;

  int get totalCalls => earningsCalls + monthTransactionCalls + rangeCalls;

  @override
  Future<Either<Failure, WalletSummary>> getEarnings() async {
    earningsCalls++;
    await gate?.call();
    return earningsResult;
  }

  @override
  Future<Either<Failure, List<WalletTransaction>>> getMonthTransactions() async {
    monthTransactionCalls++;
    await gate?.call();
    return monthTransactionsResult;
  }

  @override
  Future<Either<Failure, List<WalletTransaction>>> getTransactionsInRange({
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    rangeCalls++;
    this.fromUtc = fromUtc;
    this.toUtc = toUtc;
    rangeCallWindows.add((fromUtc: fromUtc, toUtc: toUtc));
    await gate?.call();
    final override = rangeResultFor;
    if (override != null) return override(fromUtc, toUtc);
    return rangeTransactionsResult;
  }
}

class FakeWalletSession implements WalletSessionReader {
  FakeWalletSession(this.token);

  String? token;
  int reads = 0;

  @override
  Future<String?> readAccessToken() async {
    reads++;
    return token;
  }
}

class FakeWalletRemote implements WalletRemoteDataSource {
  FakeWalletRemote({
    this.earningsResponse,
    this.monthTransactionsResponse,
    this.rangeTransactionsResponse,
  });

  WalletEarningsResponseModel? earningsResponse;
  WalletTransactionsResponseModel? monthTransactionsResponse;
  WalletTransactionsResponseModel? rangeTransactionsResponse;
  Object? error;
  final tokens = <String>[];
  int earningsCalls = 0;
  int monthTransactionCalls = 0;
  int rangeCalls = 0;
  DateTime? fromUtc;
  DateTime? toUtc;

  @override
  Future<WalletEarningsResponseModel> getEarnings({
    required String accessToken,
  }) async {
    earningsCalls++;
    tokens.add(accessToken);
    final thrown = error;
    if (thrown != null) throw thrown;
    return earningsResponse!;
  }

  @override
  Future<WalletTransactionsResponseModel> getMonthTransactions({
    required String accessToken,
  }) async {
    monthTransactionCalls++;
    tokens.add(accessToken);
    final thrown = error;
    if (thrown != null) throw thrown;
    return monthTransactionsResponse!;
  }

  @override
  Future<WalletTransactionsResponseModel> getTransactionsInRange({
    required String accessToken,
    required DateTime fromUtc,
    required DateTime toUtc,
  }) async {
    rangeCalls++;
    tokens.add(accessToken);
    this.fromUtc = fromUtc;
    this.toUtc = toUtc;
    final thrown = error;
    if (thrown != null) throw thrown;
    return rangeTransactionsResponse!;
  }
}
