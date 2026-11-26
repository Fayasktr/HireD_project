import type { NotificationItem } from '../Types'

/**
 * Deduplicates notification items by unique ID and semantic event fingerprint.
 * Prevents identical broadcast alerts (e.g. repeated driver leave requests for the same date/entity)
 * from cluttering the dropdown, while preserving unread status and the latest timestamp.
 */
export function deduplicateNotifications(items: NotificationItem[]): NotificationItem[] {
  if (!Array.isArray(items) || items.length === 0) {
    return []
  }

  const seenIds = new Set<string>()
  const groups = new Map<string, NotificationItem[]>()

  for (const item of items) {
    if (!item?.id || seenIds.has(item.id)) {
      continue
    }
    seenIds.add(item.id)

    // Build semantic fingerprint for duplicate events
    const eventTarget =
      item.data?.leaveRequestId ||
      item.data?.tripId ||
      item.data?.tripCode ||
      item.data?.orderId ||
      item.data?.driverId ||
      ''
    const forDate = item.data?.forDate || ''
    const title = (item.title || '').trim().toLowerCase()
    const body = (item.body || '').trim().toLowerCase()
    const type = (item.type || '').trim().toUpperCase()

    // Key by event target or title+body
    const key = eventTarget
      ? `${type}:${eventTarget}:${forDate}`
      : `${type}:${title}:${body}`

    const existing = groups.get(key)
    if (existing) {
      existing.push(item)
    } else {
      groups.set(key, [item])
    }
  }

  const result: NotificationItem[] = []

  for (const group of groups.values()) {
    // Sort by createdAt descending (most recent first)
    group.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    const latest = group[0]

    // If ANY notification in the group is unread, the merged notification should be unread
    const hasUnread = group.some((n) => !n.isMarkAsRead && !n.isRead)

    result.push({
      ...latest,
      isMarkAsRead: !hasUnread,
      isRead: !hasUnread,
    })
  }

  // Chronological sort
  return result.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
}

/**
 * Finds all notification IDs from the raw list that match the given item's semantic group.
 */
export function getMatchingNotificationIds(
  rawItems: NotificationItem[],
  targetItem: NotificationItem
): string[] {
  if (!Array.isArray(rawItems) || !targetItem) return [targetItem.id]

  const eventTarget =
    targetItem.data?.leaveRequestId ||
    targetItem.data?.tripId ||
    targetItem.data?.tripCode ||
    targetItem.data?.orderId ||
    targetItem.data?.driverId ||
    ''
  const forDate = targetItem.data?.forDate || ''
  const title = (targetItem.title || '').trim().toLowerCase()
  const body = (targetItem.body || '').trim().toLowerCase()
  const type = (targetItem.type || '').trim().toUpperCase()

  const targetKey = eventTarget
    ? `${type}:${eventTarget}:${forDate}`
    : `${type}:${title}:${body}`

  const matched = rawItems.filter((item) => {
    if (item.id === targetItem.id) return true
    const itemTarget =
      item.data?.leaveRequestId ||
      item.data?.tripId ||
      item.data?.tripCode ||
      item.data?.orderId ||
      item.data?.driverId ||
      ''
    const itemForDate = item.data?.forDate || ''
    const itemTitle = (item.title || '').trim().toLowerCase()
    const itemBody = (item.body || '').trim().toLowerCase()
    const itemType = (item.type || '').trim().toUpperCase()

    const itemKey = itemTarget
      ? `${itemType}:${itemTarget}:${itemForDate}`
      : `${itemType}:${itemTitle}:${itemBody}`

    return itemKey === targetKey
  })

  return matched.map((m) => m.id)
}
