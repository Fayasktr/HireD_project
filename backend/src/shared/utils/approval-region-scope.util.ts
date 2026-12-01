import { Prisma } from '@prisma/client';

const UUID = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export async function regionalApprovalWhere(
  db: Prisma.TransactionClient, regionIds: string[],
): Promise<Prisma.ApprovalRequestWhereInput> {
  if (!regionIds.length) return { id: { in: [] } };
  const candidates = await db.approvalRequest.findMany({
    where: { targetType: { in: ['COMPANY', 'TRIP', 'DRIVER', 'STATEMENT'] } },
    distinct: ['targetType', 'targetId'],
    select: { targetType: true, targetId: true },
  });
  const idsOf = (type: string) => candidates
    .filter(row => row.targetType === type && UUID.test(row.targetId))
    .map(row => row.targetId);
  const inScope = { in: regionIds };
  const select = { id: true };
  const companyScope = { regions: { some: { regionId: inScope } } };
  const [companies, trips, drivers, statements] = await Promise.all([
    db.company.findMany({ where: { id: { in: idsOf('COMPANY') }, ...companyScope }, select }),
    db.trip.findMany({ where: { id: { in: idsOf('TRIP') }, pickupRegionId: inScope }, select }),
    db.driver.findMany({
      where: { id: { in: idsOf('DRIVER') }, OR: [{ regionId: inScope }, { assignedRegions: { some: { regionId: inScope } } }] }, select,
    }),
    db.statement.findMany({ where: { id: { in: idsOf('STATEMENT') }, company: companyScope }, select }),
  ]);
  return {
    OR: [
      { targetType: 'COMPANY', targetId: { in: companies.map(({ id }) => id) } },
      { targetType: 'TRIP', targetId: { in: trips.map(({ id }) => id) } },
      { targetType: 'DRIVER', targetId: { in: drivers.map(({ id }) => id) } },
      { targetType: 'STATEMENT', targetId: { in: statements.map(({ id }) => id) } },
      { targetType: 'B2C_PACKAGE' },
      { targetId: 'GLOBAL', targetType: { in: ['COMPANY', 'DRIVER_PAYOUT_CHART'] } },
    ],
  };
}
