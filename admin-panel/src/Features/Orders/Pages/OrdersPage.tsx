import { useNavigate, useSearchParams } from 'react-router-dom'
import React, { useState, useMemo } from 'react'
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  SlidersHorizontal,
  X,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { OrderTrendsGraph } from '@/Features/Orders/Components/OrderTrendsGraph'
import { OrdersTable } from '@/Features/Orders/Components/OrdersTable'
import { OrderDetailDrawer } from '@/Features/Orders/Components/OrderDetailDrawer'
import { OrderFilterDrawer } from '@/Features/Orders/Components/OrderFilterDrawer'
import { AcceptOrderModal } from '@/Features/Orders/Components/AcceptOrderModal'
import { RejectOrderModal } from '@/Features/Orders/Components/RejectOrderModal'
import { DispatchDriverModal } from '@/Features/Orders/Components/DispatchDriverModal'
import { ReassignDriverModal } from '@/Features/Orders/Components/ReassignDriverModal'
import { CreateManualOrderModal } from '@/Features/Orders/Components/CreateManualOrderModal'
import { EditManualOrderModal } from '@/Features/Orders/Components/EditManualOrderModal'
import { usePermission } from '@/Features/Auth/Hooks/UsePermission'
import { useOrders } from '@/Features/Orders/Hooks/UseOrderQueries'
import { useCompanies } from '@/Features/B2B/Hooks/UseCompanyQueries'
import { useSafeRegionsQuery } from '@/Features/Regions/Hooks/UseRegionQueries'
import { getApiErrorMessage } from '@/Lib/Http/Errors'
import type { Order, DriverSuggestion, OrderFilterValues } from '@/Features/Orders/Types'

function formatStatusBadge(status?: string): string {
  switch (status) {
    case 'RECEIVED':
      return 'New'
    case 'HELD_FOR_CREDIT_APPROVAL':
      return 'Credit Held'
    case 'ACCEPTED':
      return 'Confirmed'
    case 'ASSIGNED':
      return 'Assigned'
    case 'REJECTED':
      return 'Declined'
    case 'CANCELLED':
      return 'Cancelled'
    default:
      return status || 'All'
  }
}

export const OrdersPage: React.FC = () => {
  const navigate = useNavigate()
  const { can } = usePermission()
  const canManageOrders = can('orders:manage')
  const [searchParams, setSearchParams] = useSearchParams()
  const linkedOrderId = searchParams.get('orderId')
  const [page, setPage] = useState<number>(1)
  const [filterValues, setFilterValues] = useState<OrderFilterValues>({
    limit: 10,
  })

  // Modal & Drawer states
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [isCreateOrderOpen, setIsCreateOrderOpen] = useState<boolean>(false)
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false)
  const [acceptingOrder, setAcceptingOrder] = useState<Order | null>(null)
  const [rejectingOrder, setRejectingOrder] = useState<Order | null>(null)
  const [dispatchingOrder, setDispatchingOrder] = useState<Order | null>(null)
  const [dispatchDriver, setDispatchDriver] = useState<DriverSuggestion | null>(null)
  const [reassigningOrder, setReassigningOrder] = useState<Order | null>(null)
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)

  // Fetch companies to map company ID to company name on active filter tags
  const { data: companiesData } = useCompanies({ limit: 100 })
  const companiesMap = useMemo(() => {
    const map: Record<string, string> = {}
    if (companiesData?.items) {
      companiesData.items.forEach((c) => {
        if (c.id) {
          map[c.id] = c.name || c.companyName || 'Company'
        }
      })
    }
    return map
  }, [companiesData])

  const { data: regionsData } = useSafeRegionsQuery({ isActive: true, limit: 100 })
  const regionsMap = useMemo(() => {
    const map: Record<string, string> = {}
    for (const r of regionsData?.items ?? []) {
      map[r.id] = r.name
    }
    return map
  }, [regionsData?.items])

  const { data, isLoading, isError, error, refetch } = useOrders({
    page,
    limit: filterValues.limit || 10,
    status: filterValues.status,
    companyId: filterValues.companyId,
    regionId: filterValues.regionId,
    date: filterValues.date,
    fromDate: filterValues.fromDate,
    toDate: filterValues.toDate,
  })

  const orders = data?.items || []
  const pagination = data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }

  // Count active filters (excluding default limit = 10)
  const activeFilterCount = useMemo(() => {
    let count = 0
    if (filterValues.companyId) count++
    if (filterValues.regionId) count++
    if (filterValues.date || filterValues.fromDate || filterValues.toDate) count++
    if (filterValues.status) count++
    if (filterValues.limit && filterValues.limit !== 10) count++
    return count
  }, [filterValues])

  const hasActiveFilters = activeFilterCount > 0

  const handleApplyFilters = (newFilters: OrderFilterValues) => {
    setFilterValues(newFilters)
    setPage(1)
  }

  const handleResetFilters = () => {
    setFilterValues({ limit: 10 })
    setPage(1)
  }

  const handleRemoveFilter = (
    key: 'companyId' | 'regionId' | 'dateRange' | 'date' | 'status' | 'limit'
  ) => {
    setFilterValues((prev) => {
      const updated = { ...prev }
      if (key === 'companyId') delete updated.companyId
      if (key === 'regionId') delete updated.regionId
      if (key === 'dateRange') {
        delete updated.fromDate
        delete updated.toDate
        delete updated.date
      }
      if (key === 'date') delete updated.date
      if (key === 'status') delete updated.status
      if (key === 'limit') updated.limit = 10
      return updated
    })
    setPage(1)
  }

  const closeOrderDetails = () => {
    setSelectedOrder(null)
    if (linkedOrderId !== null) {
      const nextParams = new URLSearchParams(searchParams)
      nextParams.delete('orderId')
      setSearchParams(nextParams, { replace: true })
    }
  }

  const handleOpenAcceptModal = (order: Order) => {
    setAcceptingOrder(order)
  }

  const handleOpenRejectModal = (order: Order) => {
    setRejectingOrder(order)
  }

  const handleOpenDispatchModal = (order: Order, driver?: DriverSuggestion) => {
    setDispatchingOrder(order)
    setDispatchDriver(driver || null)
  }

  const handleDriverAssigned = (outsourcedTripId?: string) => {
    void refetch()
    if (outsourcedTripId) navigate(`/trips/${outsourcedTripId}`)
  }

  const handleOpenReassignModal = (order: Order) => {
    setReassigningOrder(order)
  }

  return (
    <div className="space-y-4 sm:space-y-5">

      {/* Orders Intake & Fulfillment Trends Chart with Stats Cards */}
      <OrderTrendsGraph />

      {/* Order Listing Header & Filter Controls Card */}
      <div className="bg-surface rounded-2xl border border-border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-2xs">
        {/* Order Listing Information on the LEFT */}
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-text">
              Orders Queue & Triage
            </h2>
            {pagination.total > 0 && (
              <span className="text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                {pagination.total} {pagination.total === 1 ? 'Order' : 'Orders'}
              </span>
            )}
          </div>
          <p className="text-xs text-text-muted mt-0.5">
            Real-time corporate reservations, phone bookings, and active dispatch requests
          </p>
        </div>

        {/* Action & Filter Buttons on the RIGHT */}
        <div className="flex items-center gap-2 self-end sm:self-auto">
          {canManageOrders && (
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => setIsCreateOrderOpen(true)}
              className="flex items-center gap-2 text-xs font-semibold shrink-0 cursor-pointer h-10 px-4 rounded-xl shadow-xs"
              data-testid="create-order-button"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create Order</span>
            </Button>
          )}
          <Button
            type="button"
            variant={hasActiveFilters ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setIsFilterDrawerOpen(true)}
            className="flex items-center gap-2 text-xs font-semibold shrink-0 cursor-pointer h-10 px-4 rounded-xl shadow-xs"
            aria-label="Filters"
            data-testid="open-filters-button"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters</span>
            {activeFilterCount > 0 && (
              <span
                data-testid="active-filter-count-badge"
                className={`ml-1 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  hasActiveFilters ? 'bg-white text-primary' : 'bg-primary text-white'
                }`}
              >
                {activeFilterCount}
              </span>
            )}
          </Button>
        </div>
      </div>

      {/* Active Filter Chips Bar */}
      {hasActiveFilters && (
        <div
          data-testid="active-filters-bar"
          className="bg-surface/80 rounded-xl border border-border p-3 flex flex-wrap items-center gap-2 text-xs -mt-3 shadow-2xs"
        >
          <span className="text-text-muted text-[11px] font-medium mr-1 flex items-center gap-1">
            <SlidersHorizontal className="w-3 h-3 text-primary" /> Active filters:
          </span>

          {filterValues.companyId && (
            <span
              data-testid="active-filter-company"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-page border border-border text-text font-medium text-xs"
            >
              <span className="text-text-muted text-[11px]">Company:</span>
              <span className="font-semibold">{companiesMap[filterValues.companyId] || 'Selected Company'}</span>
              <button
                type="button"
                onClick={() => handleRemoveFilter('companyId')}
                className="hover:text-rose-600 transition-colors cursor-pointer ml-0.5"
                aria-label="Remove company filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          )}

          {filterValues.regionId && (
            <span
              data-testid="active-filter-region"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-page border border-border text-text font-medium text-xs"
            >
              <span className="text-text-muted text-[11px]">Region:</span>
              <span className="font-semibold">
                {regionsMap[filterValues.regionId] || 'Selected Region'}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveFilter('regionId')}
                className="hover:text-rose-600 transition-colors cursor-pointer ml-0.5"
                aria-label="Remove region filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          )}

          {(filterValues.fromDate || filterValues.toDate) && (
            <span
              data-testid="active-filter-date-range"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-page border border-border text-text font-medium text-xs"
            >
              <span className="text-text-muted text-[11px]">Date:</span>
              <span className="font-semibold">
                {filterValues.fromDate && filterValues.toDate
                  ? `${filterValues.fromDate} to ${filterValues.toDate}`
                  : filterValues.fromDate || filterValues.toDate}
              </span>
              <button
                type="button"
                onClick={() => handleRemoveFilter('dateRange')}
                className="hover:text-rose-600 transition-colors cursor-pointer ml-0.5"
                aria-label="Remove date range filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          )}

          {filterValues.date && !filterValues.fromDate && !filterValues.toDate && (
            <span
              data-testid="active-filter-single-date"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-page border border-border text-text font-medium text-xs"
            >
              <span className="text-text-muted text-[11px]">Date:</span>
              <span className="font-semibold">{filterValues.date}</span>
              <button
                type="button"
                onClick={() => handleRemoveFilter('date')}
                className="hover:text-rose-600 transition-colors cursor-pointer ml-0.5"
                aria-label="Remove single date filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          )}

          {filterValues.status && (
            <span
              data-testid="active-filter-status"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-page border border-border text-text font-medium text-xs"
            >
              <span className="text-text-muted text-[11px]">Status:</span>
              <span className="font-semibold">{formatStatusBadge(filterValues.status)}</span>
              <button
                type="button"
                onClick={() => handleRemoveFilter('status')}
                className="hover:text-rose-600 transition-colors cursor-pointer ml-0.5"
                aria-label="Remove status filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          )}

          {filterValues.limit && filterValues.limit !== 10 && (
            <span
              data-testid="active-filter-limit"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-page border border-border text-text font-medium text-xs"
            >
              <span className="text-text-muted text-[11px]">Limit:</span>
              <span className="font-semibold">{filterValues.limit} / page</span>
              <button
                type="button"
                onClick={() => handleRemoveFilter('limit')}
                className="hover:text-rose-600 transition-colors cursor-pointer ml-0.5"
                aria-label="Remove limit filter"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </span>
          )}

          <button
            type="button"
            onClick={handleResetFilters}
            className="text-[11px] text-primary hover:underline font-semibold ml-auto cursor-pointer"
          >
            Clear all filters
          </button>
        </div>
      )}

      {isError && (
        <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-center">
          <p className="text-sm font-medium text-rose-800">
            {getApiErrorMessage(error, 'Unable to load orders right now. Please try again.')}
          </p>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => refetch()}
            className="mt-3 cursor-pointer"
          >
            Retry Connection
          </Button>
        </div>
      )}

      {/* Orders Cards List */}
      <OrdersTable
        orders={orders}
        isLoading={isLoading}
        onSelectOrder={setSelectedOrder}
        onAcceptOrder={handleOpenAcceptModal}
        onRejectOrder={handleOpenRejectModal}
        onDispatchOrder={handleOpenDispatchModal}
        onReassignDriver={handleOpenReassignModal}
      />

      {/* Pagination Bar */}
      {pagination.total > 0 && (
        <div className="bg-surface rounded-2xl border border-border p-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted shadow-2xs">
          <div>
            Showing <span className="font-semibold text-text">{(pagination.page - 1) * pagination.limit + 1}</span> to{' '}
            <span className="font-semibold text-text">
              {Math.min(pagination.page * pagination.limit, pagination.total)}
            </span>{' '}
            of <span className="font-semibold text-text">{pagination.total}</span> orders
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              className="cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Previous
            </Button>
            <span className="font-medium text-text px-2">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <Button
              variant="secondary"
              size="sm"
              disabled={pagination.page >= pagination.totalPages}
              onClick={() => setPage((p) => Math.min(pagination.totalPages, p + 1))}
              className="cursor-pointer"
            >
              Next
              <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          </div>
        </div>
      )}

      {/* Filter Options Drawer */}
      <OrderFilterDrawer
        isOpen={isFilterDrawerOpen}
        onClose={() => setIsFilterDrawerOpen(false)}
        filters={filterValues}
        onApply={handleApplyFilters}
        onReset={handleResetFilters}
      />

      {/* Slide-over Inspection Drawer */}
      <OrderDetailDrawer
        order={selectedOrder}
        linkedOrderId={linkedOrderId}
        isOpen={selectedOrder !== null || linkedOrderId !== null}
        onClose={closeOrderDetails}
        onAcceptOrder={(ord) => {
          closeOrderDetails()
          handleOpenAcceptModal(ord)
        }}
        onRejectOrder={(ord) => {
          closeOrderDetails()
          handleOpenRejectModal(ord)
        }}
        onDispatchOrder={(ord, drv) => {
          closeOrderDetails()
          handleOpenDispatchModal(ord, drv)
        }}
        onReassignDriver={(ord) => {
          closeOrderDetails()
          handleOpenReassignModal(ord)
        }}
        onEditOrder={(ord) => {
          setEditingOrder(ord)
        }}
      />

      {/* Order Acceptance Confirmation Modal */}
      <AcceptOrderModal
        order={acceptingOrder}
        isOpen={Boolean(acceptingOrder)}
        onClose={() => setAcceptingOrder(null)}
        onSuccess={() => refetch()}
      />

      {/* Decline Order Modal */}
      <RejectOrderModal
        order={rejectingOrder}
        isOpen={Boolean(rejectingOrder)}
        onClose={() => setRejectingOrder(null)}
        onSuccess={() => refetch()}
      />

      {/* Direct Dispatch Driver Modal */}
      <DispatchDriverModal
        order={dispatchingOrder}
        preselectedDriver={dispatchDriver}
        isOpen={Boolean(dispatchingOrder)}
        onClose={() => {
          setDispatchingOrder(null)
          setDispatchDriver(null)
        }}
        onSuccess={handleDriverAssigned}
      />

      {/* Reassign Driver Modal */}
      <ReassignDriverModal
        order={reassigningOrder}
        isOpen={Boolean(reassigningOrder)}
        onClose={() => setReassigningOrder(null)}
        onSuccess={handleDriverAssigned}
      />

      {/* Create Manual Order Modal */}
      {canManageOrders && (
        <CreateManualOrderModal
          isOpen={isCreateOrderOpen}
          onClose={() => setIsCreateOrderOpen(false)}
          onSuccess={() => refetch()}
        />
      )}

      {/* Edit Phone/WhatsApp Booking Modal (Only for admin manual orders) */}
      <EditManualOrderModal
        order={editingOrder}
        isOpen={Boolean(editingOrder)}
        onClose={() => setEditingOrder(null)}
        onSuccess={() => {
          refetch()
          if (selectedOrder && editingOrder && selectedOrder.id === editingOrder.id) {
            setSelectedOrder((prev) => (prev ? { ...prev, ...editingOrder } : null))
          }
        }}
      />
    </div>
  )
}

