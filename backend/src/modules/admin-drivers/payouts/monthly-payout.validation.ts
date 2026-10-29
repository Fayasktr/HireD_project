import { z } from 'zod';
export const payoutMonth = z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/).refine(v => Number(v.slice(0, 4)) >= 2000, 'Invalid payout year');
export const monthlyPayoutQuery = z.object({
    month: payoutMonth.default(() => new Date().toISOString().slice(0, 7)),
    search: z.string().trim().max(150).optional(),
    status: z.enum(['ALL', 'PENDING', 'SETTLED', 'ON_HOLD']).default('ALL'),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
}).strict();
export const monthlyPayoutParams = z.object({ driverId: z.string().uuid() }).strict();
export const monthlyPayoutDetailQuery = z.object({ month: payoutMonth }).strict();
export const monthlyPayoutAction = z.object({ month: payoutMonth, reason: z.string().trim().min(1).max(1000).optional() }).strict();
export function monthRange(month: string) {
    const start = new Date(`${month}-01T00:00:00.000Z`);
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    return { start, end };
}
