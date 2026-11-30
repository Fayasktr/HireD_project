import { ApprovalRequest, PrismaClient } from '@prisma/client';
import { ApprovalRequestRecord } from '../types/approvals.types.js';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function isUuid(value: string | null | undefined): value is string {
  return Boolean(value && UUID_RE.test(value));
}

function asPayload(raw: unknown): Record<string, unknown> {
  return raw && typeof raw === 'object' && !Array.isArray(raw) ? (raw as Record<string, unknown>) : {};
}

function nonEmptyString(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

// batch-resolve maker/checker names, target labels, and region for approval records
export async function enrichApprovalRecords(
  prisma: PrismaClient,
  records: ApprovalRequest[],
): Promise<ApprovalRequestRecord[]> {
  if (records.length === 0) return [];

  const adminIds = new Set<string>();
  const companyIds = new Set<string>();
  const driverIds = new Set<string>();
  const tripIds = new Set<string>();
  const statementIds = new Set<string>();
  const packageIds = new Set<string>();
  const payoutChartIds = new Set<string>();

  for (const r of records) {
    if (isUuid(r.requestedById)) adminIds.add(r.requestedById);
    if (isUuid(r.reviewedById)) adminIds.add(r.reviewedById);
    if (!isUuid(r.targetId)) continue;

    switch (r.targetType) {
      case 'COMPANY':
        companyIds.add(r.targetId);
        break;
      case 'DRIVER':
        driverIds.add(r.targetId);
        break;
      case 'TRIP':
        tripIds.add(r.targetId);
        break;
      case 'STATEMENT':
        statementIds.add(r.targetId);
        break;
      case 'B2C_PACKAGE':
        packageIds.add(r.targetId);
        break;
      case 'DRIVER_PAYOUT_CHART':
        payoutChartIds.add(r.targetId);
        break;
      default:
        break;
    }
  }

  const [admins, companies, drivers, trips, statements, packages, payoutCharts] = await Promise.all([
    adminIds.size > 0 && prisma.admin?.findMany
      ? prisma.admin.findMany({
          where: { userId: { in: Array.from(adminIds) } },
          select: {
            userId: true,
            role: true,
            user: { select: { fullName: true, email: true } },
            regions: { select: { region: { select: { id: true, name: true } } }, take: 1 },
          },
        })
      : [],
    companyIds.size > 0 && prisma.company?.findMany
      ? prisma.company.findMany({
          where: { id: { in: Array.from(companyIds) } },
          select: {
            id: true,
            companyName: true,
            regions: { select: { region: { select: { id: true, name: true } } } },
          },
        })
      : [],
    driverIds.size > 0 && prisma.driver?.findMany
      ? prisma.driver.findMany({
          where: { id: { in: Array.from(driverIds) } },
          select: {
            id: true,
            driverCode: true,
            user: { select: { fullName: true, email: true } },
            region: { select: { id: true, name: true } },
          },
        })
      : [],
    tripIds.size > 0 && prisma.trip?.findMany
      ? prisma.trip.findMany({
          where: { id: { in: Array.from(tripIds) } },
          select: {
            id: true,
            code: true,
            company: true,
            pickupRegion: { select: { id: true, name: true } },
          },
        })
      : [],
    statementIds.size > 0 && prisma.statement?.findMany
      ? prisma.statement.findMany({
          where: { id: { in: Array.from(statementIds) } },
          select: {
            id: true,
            statementNumber: true,
            company: {
              select: {
                companyName: true,
                regions: { select: { region: { select: { id: true, name: true } } }, take: 1 },
              },
            },
          },
        })
      : [],
    packageIds.size > 0 && prisma.b2CPackage?.findMany
      ? prisma.b2CPackage.findMany({
          where: { id: { in: Array.from(packageIds) } },
          select: { id: true, name: true },
        })
      : [],
    payoutChartIds.size > 0 && prisma.driverPayoutChart?.findMany
      ? prisma.driverPayoutChart.findMany({
          where: { id: { in: Array.from(payoutChartIds) } },
          select: { id: true, name: true },
        })
      : [],
  ]);

  const adminMap = new Map(admins.map((a) => [a.userId, a]));
  const companyMap = new Map(companies.map((c) => [c.id, c]));
  const driverMap = new Map(drivers.map((d) => [d.id, d]));
  const tripMap = new Map(trips.map((t) => [t.id, t]));
  const statementMap = new Map(statements.map((s) => [s.id, s]));
  const packageMap = new Map(packages.map((p) => [p.id, p]));
  const payoutChartMap = new Map(payoutCharts.map((c) => [c.id, c]));

  return records.map((record) => {
    const payload = asPayload(record.payloadJson);
    const maker = adminMap.get(record.requestedById);
    const checker = record.reviewedById ? adminMap.get(record.reviewedById) : undefined;

    let targetName: string | null = null;
    let targetCode: string | null = null;
    let targetRegionId: string | null = null;
    let targetRegion: string | null = null;

    if (record.targetId === 'GLOBAL') {
      targetName = 'Global Default';
      targetRegion = 'Global';
    } else if (record.targetType === 'COMPANY') {
      const company = companyMap.get(record.targetId);
      targetName = company?.companyName ?? nonEmptyString(payload.companyName);
      targetRegionId = company?.regions[0]?.region?.id ?? null;
      targetRegion = company?.regions[0]?.region?.name ?? null;
    } else if (record.targetType === 'DRIVER') {
      const driver = driverMap.get(record.targetId);
      targetName = driver ? nonEmptyString(driver.user.fullName) ?? driver.user.email : nonEmptyString(payload.driverName);
      targetCode = driver?.driverCode ?? null;
      targetRegionId = driver?.region?.id ?? null;
      targetRegion = driver?.region?.name ?? null;
    } else if (record.targetType === 'TRIP') {
      const trip = tripMap.get(record.targetId);
      targetName = trip?.company ?? nonEmptyString(payload.companyName);
      targetCode = trip?.code ?? nonEmptyString(payload.tripCode);
      targetRegionId = trip?.pickupRegion?.id ?? null;
      targetRegion = trip?.pickupRegion?.name ?? null;
    } else if (record.targetType === 'STATEMENT') {
      const statement = statementMap.get(record.targetId);
      targetName = statement?.company?.companyName ?? nonEmptyString(payload.companyName);
      targetCode = statement?.statementNumber ?? nonEmptyString(payload.statementNumber);
      targetRegionId = statement?.company?.regions[0]?.region?.id ?? null;
      targetRegion = statement?.company?.regions[0]?.region?.name ?? null;
    } else if (record.targetType === 'B2C_PACKAGE') {
      const pkg = packageMap.get(record.targetId);
      targetName = pkg?.name ?? nonEmptyString(payload.name) ?? (record.targetId === 'NEW' ? 'New B2C Package' : null);
    } else if (record.targetType === 'DRIVER_PAYOUT_CHART') {
      const chart = payoutChartMap.get(record.targetId);
      targetName = chart?.name ?? nonEmptyString(payload.name) ?? 'Driver Payout Chart';
    }

    const makerName = maker ? nonEmptyString(maker.user.fullName) ?? maker.user.email : null;
    const checkerName = checker ? nonEmptyString(checker.user.fullName) ?? checker.user.email : null;
    const makerRegionId = maker?.regions[0]?.region?.id ?? null;
    const makerRegion = maker?.regions[0]?.region?.name ?? null;
    const regionId = targetRegionId ?? (record.targetType === 'GENERAL' ? makerRegionId : null);
    const regionName = nonEmptyString(payload.region) ?? targetRegion ?? makerRegion;

    return {
      ...record,
      requestedByName: makerName,
      requestedByEmail: maker?.user.email ?? null,
      requestedByRole: maker?.role ?? null,
      reviewedByName: checkerName,
      reviewedByEmail: checker?.user.email ?? null,
      reviewedByRole: checker?.role ?? null,
      targetName,
      targetCode,
      regionId,
      regionName,
      companyRegionIds: companyMap.get(record.targetId)?.regions.map(({ region }) => region.id),
    };
  });
}
