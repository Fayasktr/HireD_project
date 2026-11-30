import { describe,it,expect,vi } from 'vitest';
import { Prisma } from '@prisma/client';
import { monthlyPayoutQuery, payoutMonth, monthRange } from '../../src/modules/admin-drivers/payouts/monthly-payout.validation.js';
import { MonthlyPayoutService, presentMonthlyPayout } from '../../src/modules/admin-drivers/payouts/monthly-payout.service.js';
import { MonthlyPayoutRepository } from '../../src/modules/admin-drivers/payouts/monthly-payout.repository.js';
const money=(n:number)=>new Prisma.Decimal(n);
function fixture() {
 return {driver:{id:'driver',user:{fullName:'Test Driver'}},wallet:money(80),state:null,trips:[{id:'trip',execution:{completedAt:new Date('2026-01-31T23:59:59Z')},commercial:{walletCreditAmount:money(80),payoutStatus:'CREDITED',payoutBatchId:null},expenses:[{id:'expense',type:'PARKING',description:null,status:'APPROVED',amount:money(30),approvedAmount:money(20)}]}]} as any;
}
describe('monthly driver payouts',()=>{
 it('posts authoritative credits and one payout debit in the settlement transaction',async()=>{
  const data=fixture();const entries=new Map<string,any>();
  const batch={id:'batch',settledAt:new Date()};
  const tx={
   driver:{findUnique:vi.fn().mockResolvedValue(data.driver)},
   trip:{findMany:vi.fn().mockResolvedValue(data.trips)},
   driverMonthlyPayout:{findUnique:vi.fn().mockResolvedValue(null),upsert:vi.fn()},
   financialTransaction:{groupBy:vi.fn().mockResolvedValue([]),createMany:vi.fn(async({data}:any)=>{for(const entry of data)entries.set(entry.idempotencyKey,entry);}),findUnique:vi.fn(async({where}:any)=>entries.get(where.idempotencyKey))},
   driverPayoutBatch:{create:vi.fn().mockResolvedValue(batch)},
   tripCommercial:{updateMany:vi.fn().mockResolvedValue({count:1})},
  };
  const committed = vi.fn();
  const db = { $transaction: vi.fn(async fn => {
   const result = await fn(tx);
   committed();
   return result;
  }) };
  const sendToDriver = vi.fn().mockResolvedValue(true);
  const service = new MonthlyPayoutService(new MonthlyPayoutRepository(db as any), { sendToDriver });
  await service.action('driver', '2026-01', 'admin', false);
  expect(db.$transaction).toHaveBeenCalledWith(expect.any(Function),{isolationLevel:'Serializable'});
  expect(tx.driverPayoutBatch.create).toHaveBeenCalledWith(expect.objectContaining({data:expect.objectContaining({totalAmount:money(80),settledByAdminId:'admin'})}));
  expect([...entries.values()].map(e=>[e.type,e.amount])).toEqual([['CREDIT','80.00'],['DEBIT','80.00']]);
  expect(tx.driverMonthlyPayout.upsert).toHaveBeenCalled();
  expect(sendToDriver).toHaveBeenCalledTimes(1);
  expect(sendToDriver).toHaveBeenCalledWith({
   driverId: 'driver',
   title: 'Payout Settled',
   body: 'Your payout of ₹80.00 has been marked as settled. View your wallet for details.',
   data: { type: 'PAYOUT_CREDITED', payoutBatchId: 'batch' },
  });
  expect(sendToDriver.mock.invocationCallOrder[0]).toBeGreaterThan(committed.mock.invocationCallOrder[0]!);
 });

 it('validates months and pagination',()=>{
  expect(payoutMonth.safeParse('2026-13').success).toBe(false);
  expect(monthlyPayoutQuery.safeParse({limit:101}).success).toBe(false);
  expect(monthlyPayoutQuery.parse({month:'2026-01',page:'2'}).page).toBe(2);
  expect(monthRange('2026-12').end.toISOString()).toBe('2027-01-01T00:00:00.000Z');
 });
 it('uses credited earnings without subtracting expenses again',()=>{
  const result=presentMonthlyPayout(fixture(),'2026-01');
  expect(result.netPayoutAmount).toBe('80.00');expect(result.totalExpenses).toBe('20.00');expect(result.outstandingAmount).toBe('80.00');expect(result.status).toBe('PENDING');
 });
 it('shows zero outstanding for settled trips and gives hold precedence',()=>{
  const data=fixture();data.trips[0].commercial.payoutBatchId='batch';
  expect(presentMonthlyPayout(data,'2026-01').status).toBe('SETTLED');
  expect(presentMonthlyPayout(data,'2026-01').outstandingAmount).toBe('0.00');
  data.state={onHold:true};expect(presentMonthlyPayout(data,'2026-01').status).toBe('ON_HOLD');
 });
 it('rejects settlement on hold before creating financial records',async()=>{
  const tx={driver:{findUnique:vi.fn().mockResolvedValue(fixture().driver)},trip:{findMany:vi.fn().mockResolvedValue(fixture().trips)},driverMonthlyPayout:{findUnique:vi.fn().mockResolvedValue({onHold:true})},financialTransaction:{groupBy:vi.fn().mockResolvedValue([])},driverPayoutBatch:{create:vi.fn()}};
  const db={$transaction:vi.fn(fn=>fn(tx))};
  await expect(new MonthlyPayoutRepository(db as any).action('driver','2026-01','admin',false)).rejects.toThrow('on hold');
  expect(tx.driverPayoutBatch.create).not.toHaveBeenCalled();
 });
 it('replays an already settled payout without creating another batch',async()=>{
  const data=fixture();data.trips[0].commercial.payoutBatchId='batch';
  const tx={driver:{findUnique:vi.fn().mockResolvedValue(data.driver)},trip:{findMany:vi.fn().mockResolvedValue(data.trips)},driverMonthlyPayout:{findUnique:vi.fn().mockResolvedValue(null)},financialTransaction:{groupBy:vi.fn().mockResolvedValue([])},driverPayoutBatch:{create:vi.fn()}};
  const db={$transaction:vi.fn(fn=>fn(tx))};
  const sendToDriver = vi.fn().mockResolvedValue(true);
  const service = new MonthlyPayoutService(new MonthlyPayoutRepository(db as any), { sendToDriver });
  await expect(service.action('driver', '2026-01', 'admin', false)).resolves.toMatchObject({ status: 'SETTLED' });
  expect(tx.driverPayoutBatch.create).not.toHaveBeenCalled();
  expect(sendToDriver).not.toHaveBeenCalled();
 });
});
