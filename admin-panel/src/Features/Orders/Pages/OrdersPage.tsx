import React, { useState } from 'react'
import {
  PhoneCall,
  Search,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { OrdersMetricsCards } from '@/Features/Orders/Components/OrdersMetricsCards'
import { OrdersTable } from '@/Features/Orders/Components/OrdersTable'
import { OrderDetailDrawer } from '@/Features/Orders/Components/OrderDetailDrawer'
import { AcceptOrderModal } from '@/Features/Orders/Components/AcceptOrderModal'
import { AdjustFareModal } from '@/Features/Orders/Components/AdjustFareModal'
import { RejectOrderModal } from '@/Features/Orders/Components/RejectOrderModal'
import { DispatchDriverModal } from '@/Features/Orders/Components/DispatchDriverModal'
import { ReassignDriverModal } from '@/Features/Orders/Components/ReassignDriverModal'
import { CreateManualOrderModal } from '@/Features/Orders/Components/CreateManualOrderModal'
import { EditManualOrderModal } from '@/Features/Orders/Components/EditManualOrderModal'
import { useOrders } from '@/Features/Orders/Hooks/UseOrderQueries'
import type { Order, OrderStatus, DriverSuggestion } from '@/Features/Orders/Types/Index'

export const OrdersPage: React.FC = () => {
  const [page, setPage] = useState<number>(1)
  const [search, setSearch] = useState<string>('')
  const [statusFilter, setStatusFilter] = useState<'ALL_TRIAGE' | OrderStatus | undefined>(undefined)

  // Modal & Drawer states
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null)
  const [isDetailDrawerOpen, setIsDetailDrawerOpen] = useState<boolean>(false)
  const [acceptingOrder, setAcceptingOrder] = useState<Order | null>(null)
  const [adjustingOrder, setAdjustingOrder] = useState<Order | null>(null)
  const [rejectingOrder, setRejectingOrder] = useState<Order | null>(null)
  const [dispatchingOrder, setDispatchingOrder] = useState<Order | null>(null)
  const [dispatchDriver, setDispatchDriver] = useState<DriverSuggestion | null>(null)
  const [reassigningOrder, setReassigningOrder] = useState<Order | null>(null)
  const [isCreateModalOpen, setIsCreateModalOpen] = useState<boolean>(false)
  const [editingOrder, setEditingOrder] = useState<Order | null>(null)

  const { data, isLoading, isFetching, refetch } = useOrders({
    page,
    limit: 10,
    status: statusFilter,
    search: search.trim() || undefined,
  })

  const orders = data?.items || []
  const pagination = data?.pagination || { page: 1, limit: 10, total: 0, totalPages: 1 }
  const summary = data?.summary || {
    totalOrders: 0,
    received: 0,
    accepted: 0,
    assigned: 0,
    rejected: 0,
  }

  const handleSelectOrder = (order: Order) => {
    setSelectedOrder(order)
    setIsDetailDrawerOpen(true)
  }

  const handleOpenAcceptModal = (order: Order) => {
    setAcceptingOrder(order)
  }

  const handleOpenAdjustModal = (order: Order) => {
    setAdjustingOrder(order)
  }

  const handleOpenRejectModal = (order: Order) => {
    setRejectingOrder(order)
  }

  const handleOpenDispatchModal = (order: Order, driver?: DriverSuggestion) => {
    setDispatchingOrder(order)
    setDispatchDriver(driver || null)
  }

  const handleOpenReassignModal = (order: Order) => {
    setReassigningOrder(order)
  }

  return (
    <div className="p-6 sm:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-text tracking-tight">Orders Inbox</h1>
        </div>

        <div className="flex items-center gap-3">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => refetch()}
            disabled={isFetching}
            className="cursor-pointer"
            title="Refresh Orders"
          >
            <RefreshCw className={`w-4 h-4 mr-1.5 ${isFetching ? 'animate-spin' : ''}`} />
            Refresh
          </Button>

          <Button
            size="sm"
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white font-medium px-4 py-2 rounded-xl shadow-xs hover:shadow-sm transition-all duration-150 cursor-pointer flex items-center gap-2"
          >
            <PhoneCall className="w-4 h-4" />
            Create Phone Order
          </Button>
        </div>
      </div>

      {/* Metrics Summary Cards */}
      <OrdersMetricsCards summary={summary} />

      {/* Main Table Card (Joined Filters, Table & Pagination) */}
      <div className="bg-surface rounded-2xl border border-border shadow-2xs overflow-hidden">
        {/* Search & Filter Header Row */}
        <div className="p-4 sm:p-5 border-b border-border flex flex-col sm:flex-row items-center justify-between gap-4">
          {/* Search Input on the LEFT */}
          <div className="relative w-full sm:w-80 shrink-0">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <Input
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
              placeholder="Search order, company, route..."
              className="pl-10 text-xs"
            />
          </div>

          {/* Status Filter Tabs on the RIGHT */}
          <div className="flex items-center gap-1.5 overflow-x-auto w-full sm:w-auto justify-start sm:justify-end text-xs font-medium">
            {[
              { id: undefined, label: 'All' },
              { id: 'RECEIVED' as OrderStatus, label: 'New' },
              { id: 'ACCEPTED' as OrderStatus, label: 'Confirmed' },
              { id: 'ASSIGNED' as OrderStatus, label: 'Assigned' },
              { id: 'REJECTED' as OrderStatus, label: 'Declined' },
            ].map((tab) => {
              const isActive = statusFilter === tab.id
              return (
                <button
                  key={String(tab.id ?? 'ALL')}
                  type="button"
                  onClick={() => {
                    setStatusFilter(tab.id)
                    setPage(1)
                  }}
                  className={`px-3.5 py-1.5 rounded-xl transition-colors cursor-pointer whitespace-nowrap ${
                    isActive
                      ? 'bg-primary text-white font-semibold shadow-xs'
                      : 'bg-page/70 text-text-muted hover:text-text hover:bg-gray-100'
                  }`}
                >
                  {tab.label}
                </button>
              )
            })}
          </div>
        </div>

        {/* Orders Table */}
        <OrdersTable
          orders={orders}
          isLoading={isLoading}
          onSelectOrder={handleSelectOrder}
          onAcceptOrder={handleOpenAcceptModal}
          onRejectOrder={handleOpenRejectModal}
          onDispatchOrder={handleOpenDispatchModal}
          onReassignDriver={handleOpenReassignModal}
        />

        {/* Pagination Bar (Joined at Bottom of Card) */}
        {pagination.total > 0 && (
          <div className="p-4 sm:px-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-text-muted bg-surface">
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
      </div>

      {/* Slide-over Inspection Drawer */}
      <OrderDetailDrawer
        order={selectedOrder}
        isOpen={isDetailDrawerOpen}
        onClose={() => {
          setIsDetailDrawerOpen(false)
          setSelectedOrder(null)
        }}
        onAcceptOrder={(ord) => {
          setIsDetailDrawerOpen(false)
          handleOpenAcceptModal(ord)
        }}
        onRejectOrder={(ord) => {
          setIsDetailDrawerOpen(false)
          handleOpenRejectModal(ord)
        }}
        onAdjustFare={(ord) => {
          setIsDetailDrawerOpen(false)
          handleOpenAdjustModal(ord)
        }}
        onDispatchOrder={(ord, drv) => {
          setIsDetailDrawerOpen(false)
          handleOpenDispatchModal(ord, drv)
        }}
        onReassignDriver={(ord) => {
          setIsDetailDrawerOpen(false)
          handleOpenReassignModal(ord)
        }}
        onEditOrder={(ord) => {
          setEditingOrder(ord)
        }}
      />

      {/* Commercial Fare Confirmation Modal */}
      <AcceptOrderModal
        order={acceptingOrder}
        isOpen={Boolean(acceptingOrder)}
        onClose={() => setAcceptingOrder(null)}
        onSuccess={() => refetch()}
      />

      {/* Pre-Settlement Fare Adjustment Modal */}
      <AdjustFareModal
        order={adjustingOrder}
        isOpen={Boolean(adjustingOrder)}
        onClose={() => setAdjustingOrder(null)}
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
        onSuccess={() => refetch()}
      />

      {/* Reassign Driver Modal */}
      <ReassignDriverModal
        order={reassigningOrder}
        isOpen={Boolean(reassigningOrder)}
        onClose={() => setReassigningOrder(null)}
        onSuccess={() => refetch()}
      />

      {/* Intake Phone/WhatsApp Booking Modal */}
      <CreateManualOrderModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        onSuccess={() => refetch()}
      />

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
