import React from 'react'
import {
  Building2,
  Mail,
  Phone,
  MoreVertical,
  SlidersHorizontal,
  Edit2,
  ShieldAlert,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react'
import { Badge } from '@/Components/Ui/Badge'
import type { Company, CompanyStatus } from '@/Features/B2B/Types/Index'

interface B2BTableProps {
  companies: Company[]
  isLoading: boolean
  onSelectCompany: (company: Company) => void
  onEditCompany: (company: Company) => void
  onConfigCommission: (company: Company) => void
  onToggleStatus: (company: Company, targetStatus: CompanyStatus) => void
}

export const B2BTable: React.FC<B2BTableProps> = ({
  companies,
  isLoading,
  onSelectCompany,
  onEditCompany,
  onConfigCommission,
  onToggleStatus,
}) => {
  const [openMenuId, setOpenMenuId] = React.useState<string | null>(null)

  React.useEffect(() => {
    const handleOutsideClick = () => setOpenMenuId(null)
    window.addEventListener('click', handleOutsideClick)
    return () => window.removeEventListener('click', handleOutsideClick)
  }, [])

  if (isLoading && companies.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
        <div className="inline-block animate-spin w-8 h-8 border-4 border-violet-600 border-t-transparent rounded-full mb-3" />
        <p className="text-sm font-medium text-slate-500 dark:text-slate-400">Loading corporate partners...</p>
      </div>
    )
  }

  if (companies.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-12 text-center">
        <Building2 className="w-12 h-12 text-slate-300 dark:text-slate-600 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-slate-900 dark:text-white">No Corporate Partners Found</h3>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
          Try adjusting your search criteria or register a new company profile.
        </p>
      </div>
    )
  }

  return (
    <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-xs overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm border-collapse">
          <thead>
            <tr className="border-b border-slate-200 dark:border-slate-800 bg-slate-50/75 dark:bg-slate-800/50 text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              <th className="py-3.5 px-4">Company Details</th>
              <th className="py-3.5 px-4">Primary SPOC</th>
              <th className="py-3.5 px-4">Contract Split</th>
              <th className="py-3.5 px-4">Account Status</th>
              <th className="py-3.5 px-4">Onboarded</th>
              <th className="py-3.5 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-slate-700 dark:text-slate-300 font-normal">
            {companies.map((company) => {
              const driverSplit = company.activeCommissionConfig?.driverSharePct ?? 30
              const hiredSplit = company.activeCommissionConfig?.hiredSharePct ?? 70
              const isActive = company.status === 'ACTIVE'

              return (
                <tr
                  key={company.id}
                  className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors cursor-pointer group"
                  onClick={() => onSelectCompany(company)}
                >
                  {/* Company Name & GSTIN */}
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col">
                      <span className="font-semibold text-slate-900 dark:text-white group-hover:text-violet-600 dark:group-hover:text-violet-400 transition-colors flex items-center gap-1.5">
                        {company.name}
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="font-mono text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700">
                          {company.gstin}
                        </span>
                      </div>
                    </div>
                  </td>

                  {/* SPOC Details */}
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col gap-0.5">
                      <span className="font-medium text-slate-900 dark:text-white text-xs">
                        {company.spoc?.name || 'Unassigned'}
                      </span>
                      <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Mail className="w-3 h-3 shrink-0" />
                        {company.spoc?.email}
                      </span>
                      {company.spoc?.phone && (
                        <span className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1">
                          <Phone className="w-3 h-3 shrink-0" />
                          {company.spoc?.phone}
                        </span>
                      )}
                    </div>
                  </td>

                  {/* Contract Split */}
                  <td className="py-3.5 px-4">
                    <div className="flex flex-col gap-1 w-44">
                      <div className="flex items-center justify-between text-xs font-semibold">
                        <span className="text-emerald-700 dark:text-emerald-400 flex items-center gap-0.5">
                          {driverSplit}% Driver
                        </span>
                        <span className="text-violet-700 dark:text-violet-400 flex items-center gap-0.5">
                          {hiredSplit}% HireD
                        </span>
                      </div>
                      <div className="w-full bg-violet-100 dark:bg-violet-950/60 rounded-full h-2 overflow-hidden flex">
                        <div
                          className="bg-emerald-500 h-2"
                          style={{ width: `${driverSplit}%` }}
                          title={`Driver Share: ${driverSplit}%`}
                        />
                        <div
                          className="bg-violet-600 h-2"
                          style={{ width: `${hiredSplit}%` }}
                          title={`HireD Share: ${hiredSplit}%`}
                        />
                      </div>
                    </div>
                  </td>

                  {/* Status Badge */}
                  <td className="py-3.5 px-4">
                    <Badge
                      variant={isActive ? 'success' : 'danger'}
                      className="inline-flex items-center gap-1 font-semibold text-xs px-2.5 py-0.5"
                    >
                      {isActive ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" /> Active
                        </>
                      ) : (
                        <>
                          <ShieldAlert className="w-3 h-3" /> Suspended
                        </>
                      )}
                    </Badge>
                  </td>

                  {/* Created Date */}
                  <td className="py-3.5 px-4 text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
                    {new Date(company.createdAt).toLocaleDateString('en-IN', {
                      year: 'numeric',
                      month: 'short',
                      day: 'numeric',
                    })}
                  </td>

                  {/* Actions Dropdown */}
                  <td
                    className="py-3.5 px-4 text-right relative"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        aria-label="Edit Profile"
                        title="Edit Profile Details"
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation()
                          onEditCompany(company)
                        }}
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        aria-label="Configure Commission"
                        title="Configure Commission & Rates"
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 hover:text-violet-600 transition-colors cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation()
                          onConfigCommission(company)
                        }}
                      >
                        <SlidersHorizontal className="w-4 h-4" />
                      </button>

                      <button
                        type="button"
                        aria-label={isActive ? 'Suspend Account' : 'Reactivate Account'}
                        title={isActive ? 'Suspend Account' : 'Reactivate Account'}
                        className={`p-1.5 rounded-lg transition-colors cursor-pointer ${
                          isActive
                            ? 'text-slate-500 dark:text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                            : 'text-slate-500 dark:text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                        }`}
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggleStatus(company, isActive ? 'SUSPENDED' : 'ACTIVE')
                        }}
                      >
                        {isActive ? <ShieldAlert className="w-4 h-4" /> : <CheckCircle2 className="w-4 h-4" />}
                      </button>

                      <button
                        type="button"
                        aria-label="Actions"
                        className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 dark:text-slate-400 focus:outline-hidden cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation()
                          setOpenMenuId(openMenuId === company.id ? null : company.id)
                        }}
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>

                    {openMenuId === company.id && (
                      <div
                        className="absolute right-4 mt-1 w-48 bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl shadow-lg py-1.5 z-20 text-left"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                          onClick={() => {
                            setOpenMenuId(null)
                            onSelectCompany(company)
                          }}
                        >
                          <ExternalLink className="w-3.5 h-3.5 text-slate-400" />
                          View 360 Profile
                        </button>

                        <button
                          type="button"
                          className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                          onClick={() => {
                            setOpenMenuId(null)
                            onEditCompany(company)
                          }}
                        >
                          <Edit2 className="w-3.5 h-3.5 text-slate-400" />
                          Edit Profile Details
                        </button>

                        <button
                          type="button"
                          className="w-full px-3 py-1.5 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 flex items-center gap-2 cursor-pointer"
                          onClick={() => {
                            setOpenMenuId(null)
                            onConfigCommission(company)
                          }}
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5 text-violet-500" />
                          Configure Rates
                        </button>

                        <div className="border-t border-slate-100 dark:border-slate-800 my-1" />

                        <button
                          type="button"
                          className={`w-full px-3 py-1.5 text-xs flex items-center gap-2 cursor-pointer ${
                            isActive
                              ? 'text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                              : 'text-emerald-600 dark:text-emerald-400 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                          }`}
                          onClick={() => {
                            setOpenMenuId(null)
                            onToggleStatus(company, isActive ? 'SUSPENDED' : 'ACTIVE')
                          }}
                        >
                          {isActive ? (
                            <>
                              <ShieldAlert className="w-3.5 h-3.5" />
                              Suspend Account
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              Reactivate Account
                            </>
                          )}
                        </button>
                      </div>
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
