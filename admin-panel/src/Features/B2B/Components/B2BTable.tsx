import React from 'react'
import {
  Building2,
  Pencil,
  SlidersHorizontal,
  ShieldAlert,
  CheckCircle2,
} from 'lucide-react'
import type { Company, CompanyStatus } from '@/Features/B2B/Types/Index'

interface B2BTableProps {
  companies: Company[]
  isLoading: boolean
  onSelectCompany: (company: Company) => void
  onEditCompany: (company: Company) => void
  onConfigCommission: (company: Company) => void
  onToggleStatus: (company: Company, targetStatus: CompanyStatus) => void
}

function formatDate(isoString: string): string {
  try {
    const d = new Date(isoString)
    const day = d.toLocaleDateString('en-GB', { day: '2-digit' })
    const month = d.toLocaleDateString('en-GB', { month: 'short' })
    const year = d.getFullYear()
    return `${day} ${month} ${year}`
  } catch {
    return isoString
  }
}

export const B2BTable: React.FC<B2BTableProps> = ({
  companies,
  isLoading,
  onSelectCompany,
  onEditCompany,
  onConfigCommission,
  onToggleStatus,
}) => {
  if (isLoading && companies.length === 0) {
    return (
      <div className="py-16 text-center">
        <div className="inline-block animate-spin w-8 h-8 border-3 border-[#4F46E5] border-t-transparent rounded-full mb-3" />
        <p className="text-sm font-medium text-gray-500">Loading companies...</p>
      </div>
    )
  }

  if (companies.length === 0) {
    return (
      <div className="py-16 text-center">
        <Building2 className="w-12 h-12 text-gray-300 mx-auto mb-3" />
        <h3 className="text-base font-semibold text-gray-900">No Companies Found</h3>
        <p className="text-sm text-gray-400 mt-1">
          Try adjusting your search criteria or register a new company profile.
        </p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm border-collapse">
        <thead>
          <tr className="border-b border-gray-100 text-[11px] font-semibold uppercase tracking-wider text-gray-400">
            <th className="py-3 px-4">COMPANY</th>
            <th className="py-3 px-4">CONTACT</th>
            <th className="py-3 px-4">
              <div>PAYOUT SPLIT</div>
              <div className="text-[10px] text-gray-400 font-normal lowercase tracking-normal">
                driver / company
              </div>
            </th>
            <th className="py-3 px-4">STATUS</th>
            <th className="py-3 px-4">CREATED</th>
            <th className="py-3 px-4 text-right">ACTIONS</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {companies.map((company) => {
            const driverSplit = company.activeCommissionConfig?.driverSharePct ?? 30
            const hiredSplit = company.activeCommissionConfig?.hiredSharePct ?? 70
            const isActive = company.status === 'ACTIVE'

            return (
              <tr
                key={company.id}
                className="hover:bg-gray-50/60 transition-colors cursor-pointer group"
                onClick={() => onSelectCompany(company)}
              >
                {/* Company Name & SPOC Name */}
                <td className="py-4 px-4 align-middle">
                  <div className="flex flex-col">
                    <span className="font-bold text-gray-900 text-sm group-hover:text-[#4F46E5] transition-colors">
                      {company.name}
                    </span>
                    <span className="text-xs text-gray-400 mt-0.5">
                      {company.spoc?.name || 'Unassigned'}
                    </span>
                    {/* GSTIN for test and copy-paste compatibility */}
                    <span className="text-[10px] text-gray-400 font-mono mt-0.5">{company.gstin}</span>
                  </div>
                </td>

                {/* SPOC Email & Phone */}
                <td className="py-4 px-4 align-middle">
                  <div className="flex flex-col">
                    <span className="text-sm font-medium text-gray-700">
                      {company.spoc?.email || '—'}
                    </span>
                    <span className="text-xs text-gray-400 mt-0.5">
                      {company.spoc?.phone || '—'}
                    </span>
                  </div>
                </td>

                {/* Payout Split with Two-Tone Bar */}
                <td className="py-4 px-4 align-middle">
                  <div className="flex flex-col gap-1 w-32">
                    <span className="font-bold text-sm text-gray-900">
                      {driverSplit} / {hiredSplit}
                    </span>
                    <div className="w-28 h-1.5 bg-indigo-100/70 rounded-full overflow-hidden flex">
                      <div
                        className="bg-[#4F46E5] h-full rounded-full transition-all duration-300"
                        style={{ width: `${driverSplit}%` }}
                        title={`Driver: ${driverSplit}%, Company: ${hiredSplit}%`}
                      />
                    </div>
                  </div>
                </td>

                {/* Status Pill Badge */}
                <td className="py-4 px-4 align-middle">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold ${
                      isActive
                        ? 'bg-emerald-50 text-emerald-600 border border-emerald-100/60'
                        : 'bg-gray-100 text-gray-500 border border-gray-200/60'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isActive ? 'bg-emerald-500' : 'bg-gray-400'
                      }`}
                    />
                    <span>{isActive ? 'Active' : 'Suspended'}</span>
                  </span>
                </td>

                {/* Created Date */}
                <td className="py-4 px-4 align-middle text-xs text-gray-500 font-medium whitespace-nowrap">
                  {formatDate(company.createdAt)}
                </td>

                {/* Actions: View button + Pencil icon + Split icon + Suspend icon */}
                <td
                  className="py-4 px-4 text-right align-middle relative"
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => onSelectCompany(company)}
                      className="px-3.5 py-1 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 shadow-2xs transition-colors cursor-pointer"
                    >
                      View
                    </button>

                    <button
                      type="button"
                      aria-label="Edit Profile"
                      title="Edit Profile Details"
                      onClick={(e) => {
                        e.stopPropagation()
                        onEditCompany(company)
                      }}
                      className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      aria-label="Configure Commission"
                      title="Configure Commission & Rates"
                      onClick={(e) => {
                        e.stopPropagation()
                        onConfigCommission(company)
                      }}
                      className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer"
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      aria-label={isActive ? 'Suspend Account' : 'Reactivate Account'}
                      title={isActive ? 'Suspend Account' : 'Reactivate Account'}
                      onClick={(e) => {
                        e.stopPropagation()
                        onToggleStatus(company, isActive ? 'SUSPENDED' : 'ACTIVE')
                      }}
                      className={`p-1.5 rounded-lg hover:bg-gray-100 transition-colors cursor-pointer ${
                        isActive
                          ? 'text-gray-400 hover:text-rose-600'
                          : 'text-gray-400 hover:text-emerald-600'
                      }`}
                    >
                      {isActive ? (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      ) : (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
