import { describe, expect, it, vi } from 'vitest';
import { PrismaNotificationRepository } from '../../src/modules/notifications/repositories/notification.repository';

describe('PrismaNotificationRepository company scoping', () => {
  it('shares exactly the unread-only count and keeps a separate count for type-filtered inboxes', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(3);
    const repo = new PrismaNotificationRepository({ notification: { findMany, count } } as any);

    await expect(repo.findByCompanyId('comp-1', { isMarkAsRead: false })).resolves.toMatchObject({
      totalCount: 3, unreadCount: 3,
    });
    expect(count).toHaveBeenCalledTimes(1);
    expect(count).toHaveBeenCalledWith({
      where: { companyId: 'comp-1', userId: null, isMarkAsRead: false },
    });

    count.mockClear().mockResolvedValueOnce(1).mockResolvedValueOnce(7);
    await expect(repo.findByCompanyId('comp-1', { isMarkAsRead: false, type: 'INFO' })).resolves.toMatchObject({
      totalCount: 1, unreadCount: 7,
    });
    expect(count).toHaveBeenCalledTimes(2);
  });
  it('filters findByCompanyId and unreadCount to userId: null so staff notifications are excluded', async () => {
    const findMany = vi.fn().mockResolvedValue([]);
    const count = vi.fn().mockResolvedValue(0);
    const prisma = {
      notification: {
        findMany,
        count,
      },
    } as any;

    const repo = new PrismaNotificationRepository(prisma);
    await repo.findByCompanyId('comp-1', { page: 1, limit: 20 });

    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({
        where: { companyId: 'comp-1', userId: null },
      }),
    );
    expect(count).toHaveBeenNthCalledWith(1, {
      where: { companyId: 'comp-1', userId: null },
    });
    expect(count).toHaveBeenNthCalledWith(2, {
      where: { companyId: 'comp-1', userId: null, isMarkAsRead: false },
    });
  });

  it('scopes company markAsRead and markAllAsRead to userId: null when userId is not provided', async () => {
    const findFirst = vi.fn().mockResolvedValue(null);
    const updateMany = vi.fn().mockResolvedValue({ count: 2 });
    const prisma = {
      notification: {
        findFirst,
        updateMany,
      },
    } as any;

    const repo = new PrismaNotificationRepository(prisma);
    await repo.markAsRead('notif-1', { companyId: 'comp-1' });
    await repo.markAllAsRead({ companyId: 'comp-1' });

    expect(findFirst).toHaveBeenCalledWith({
      where: { id: 'notif-1', companyId: 'comp-1', userId: null },
    });
    expect(updateMany).toHaveBeenCalledWith({
      where: { isMarkAsRead: false, companyId: 'comp-1', userId: null },
      data: expect.objectContaining({ isMarkAsRead: true }),
    });
  });
});
