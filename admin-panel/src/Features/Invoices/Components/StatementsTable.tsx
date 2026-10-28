import { Search, Eye, CheckCircle2, Send, FileEdit, Building2, Calendar, ShieldCheck, ShieldAlert } from 'lucide-react'
import type { Statement, StatementStatus } from '../Types'

interface StatementsTableProps {
  statements: Statement[]
  isLoading?: boolean
  selectedStatus: StatementStatus | 'ALL'
  onSelectStatus: (status: StatementStatus | 'ALL') => void
  searchQuery: string
  onSearchChange: (query: string) => void
  selectedMonth: string
  onMonthChange: (month: string) => void
  onViewDetails: (statement: Statement) => void
  onSignOff: (statement: Statement) => void
  onVerify: (statement: Statement) => void
  onPublish: (statement: Statement) => void
}

export function StatementsTable({
  statements,
  isLoading,
  selectedStatus,
  onSelectStatus,
  searchQuery,
  onSearchChange,
  selectedMonth,
  onMonthChange,
  onViewDetails,
  onSignOff,
  onVerify,
  onPublish,
}: StatementsTableProps) {
  const tabs: { label: string; value: StatementStatus | 'ALL' }[] = [
    { label: 'All Statements', value: 'ALL' },
    { label: 'Pending Verification', value: 'PENDING_VERIFICATION' },
    { label: 'Drafts', value: 'DRAFT' },
    { label: 'Verified', value: 'VERIFIED' },
    { label: 'Published', value: 'PUBLISHED' },
  ]

  const getStatusBadge = (status: StatementStatus) => {
    switch (status) {
      case 'DRAFT':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-gray-100 text-gray-700 border border-gray-200 uppercase tracking-wider">
            <FileEdit className="w-3 h-3" />
            Draft
          </span>
        )
      case 'PENDING_VERIFICATION':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-800 border border-amber-200 uppercase tracking-wider">
            <ShieldAlert className="w-3 h-3 text-amber-600" />
            Pending 2nd Verify
          </span>
        )
      case 'VERIFIED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 uppercase tracking-wider">
            <ShieldCheck className="w-3 h-3 text-emerald-600" />
            Verified (Dual)
          </span>
        )
      case 'PUBLISHED':
        return (
          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-blue-50 text-blue-800 border border-blue-200 uppercase tracking-wider">
            <Send className="w-3 h-3 text-blue-600" />
            Published
          </span>
        )
    }
  }

  return (
    <div className="bg-surface border border-border rounded-2xl shadow-2xs overflow-hidden">
      {/* Control Bar: Status Tabs + Search & Filters */}
      <div className="p-4 sm:p-5 border-b border-border flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4">
        {/* Status Tabs */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0 scrollbar-none">
          {tabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              onClick={() => onSelectStatus(tab.value)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                selectedStatus === tab.value
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-page hover:bg-border/60 text-text-muted hover:text-text'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search & Month Filter */}
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 sm:gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-text-muted absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search statements or clients..."
              className="w-full pl-9 pr-3 py-1.5 bg-page border border-border rounded-xl text-xs text-text placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <Calendar className="w-4 h-4 text-text-muted shrink-0" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => onMonthChange(e.target.value)}
              className="py-1.5 px-2 bg-page border border-border rounded-xl text-xs text-text focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-all"
            />
            {selectedMonth && (
              <button
                type="button"
                onClick={() => onMonthChange('')}
                className="text-[11px] text-text-muted hover:text-text underline cursor-pointer px-1"
              >
                Clear
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Table Content */}
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-border bg-page/40 text-[11px] font-semibold text-text-muted uppercase tracking-wider">
              <th className="py-3 px-4">Statement #</th>
              <th className="py-3 px-4">Partner Company</th>
              <th className="py-3 px-4">Month</th>
              <th className="py-3 px-4">Trips</th>
              <th className="py-3 px-4">Financials (Total / Payout / Share)</th>
              <th className="py-3 px-4">Status & Verification</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border text-xs text-text">
            {isLoading ? (
              <tr>
                <td colSpan={7} className="text-center py-12 text-text-muted">
                  Loading statements...
                </td>
              </tr>
            ) : statements.length === 0 ? (
              <tr>
                <td colSpan={7} className="text-center py-12 text-text-muted">
                  No statements found matching your criteria.
                </td>
              </tr>
            ) : (
              statements.map((statement) => (
                <tr
                  key={statement.id}
                  data-testid={`statement-row-${statement.id}`}
                  className="hover:bg-page/50 transition-colors cursor-pointer group"
                  onClick={() => onViewDetails(statement)}
                >
                  {/* Statement Number */}
                  <td className="py-3.5 px-4 font-mono font-bold text-primary">
                    {statement.statementNumber}
                  </td>

                  {/* Partner Company */}
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-lg bg-page border border-border flex items-center justify-center shrink-0">
                        <Building2 className="w-3.5 h-3.5 text-text-muted" />
                      </div>
                      <div className="min-w-0">
                        <span className="font-semibold text-text block truncate">
                          {statement.companyName}
                        </span>
                        {statement.companyContactEmail && (
                          <span className="text-[11px] text-text-muted block truncate">
                            {statement.companyContactEmail}
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  {/* Month */}
                  <td className="py-3.5 px-4 font-medium text-text-muted">
                    {statement.month}
                  </td>

                  {/* Trips Count */}
                  <td className="py-3.5 px-4">
                    <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-page border border-border font-mono font-medium">
                      {statement.tripsCount} trips
                    </span>
                  </td>

                  {/* Financials Breakdown */}
                  <td className="py-3.5 px-4">
                    <div className="font-bold text-text">
                      ₹{statement.totalTripAmount.toLocaleString('en-IN')}
                    </div>
                    <div className="text-[11px] text-text-muted flex items-center gap-1.5 mt-0.5">
                      <span className="text-emerald-700 font-medium">
                        Driver: ₹{statement.totalDriverShare.toLocaleString('en-IN')}
                      </span>
                      <span>•</span>
                      <span className="text-indigo-700 font-medium">
                        HireD: ₹{statement.totalCompanyShare.toLocaleString('en-IN')}
                      </span>
                    </div>
                  </td>

                  {/* Status & Verification Badges */}
                  <td className="py-3.5 px-4">
                    <div>{getStatusBadge(statement.status)}</div>
                    <div className="text-[10px] text-text-muted mt-1 truncate max-w-[180px]">
                      {statement.status === 'DRAFT' && 'Pending creator sign-off'}
                      {statement.status === 'PENDING_VERIFICATION' && (
                        <span>Signed off by {statement.creatorAdminEmail?.split('@')[0] || 'Admin'}</span>
                      )}
                      {statement.status === 'VERIFIED' && (
                        <span>Verified by {statement.verifierAdminEmail?.split('@')[0] || '2nd Admin'}</span>
                      )}
                      {statement.status === 'PUBLISHED' && 'Live in partner portal'}
                    </div>
                  </td>

                  {/* Row Actions */}
                  <td
                    className="py-3.5 px-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        type="button"
                        aria-label="View Statement Details"
                        onClick={() => onViewDetails(statement)}
                        className="p-1.5 rounded-lg border border-border text-text-muted hover:text-text hover:bg-page transition-colors cursor-pointer"
                        title="View details"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      {statement.status === 'DRAFT' && (
                        <button
                          type="button"
                          onClick={() => onSignOff(statement)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-primary hover:bg-primary-hover text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <FileEdit className="w-3.5 h-3.5" />
                          Sign Off
                        </button>
                      )}

                      {statement.status === 'PENDING_VERIFICATION' && (
                        <button
                          type="button"
                          onClick={() => onVerify(statement)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verify
                        </button>
                      )}

                      {statement.status === 'VERIFIED' && (
                        <button
                          type="button"
                          onClick={() => onPublish(statement)}
                          className="px-2.5 py-1.5 rounded-lg text-xs font-semibold bg-blue-600 hover:bg-blue-700 text-white shadow-xs transition-colors cursor-pointer flex items-center gap-1"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Publish
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
