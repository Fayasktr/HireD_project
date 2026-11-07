import React, { useState } from 'react'
import {
  Mail,
  Phone,
  MessageSquare,
  ShieldAlert,
  Save,
  Pencil,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { PhoneInput, SUPPORTED_COUNTRIES } from '@/Components/Ui/PhoneInput'
import { toast } from '@/Store/UseToastStore'
import { cn } from '@/Lib/Utils'
import {
  usePointOfContactQuery,
  useUpdatePointOfContactMutation,
} from '../Hooks/UseProfileQueries'
import type { PointOfContactConfig } from '../Types'

interface PointOfContactFormContentProps {
  contact: PointOfContactConfig
}

function parsePhoneAndCountry(rawPhone?: string | null): { countryCode: string; phone: string } {
  if (!rawPhone) return { countryCode: '+91', phone: '' }
  const trimmed = rawPhone.trim()
  if (!trimmed) return { countryCode: '+91', phone: '' }

  const sorted = [...SUPPORTED_COUNTRIES].sort((a, b) => b.dialCode.length - a.dialCode.length)
  for (const c of sorted) {
    if (trimmed.startsWith(c.dialCode)) {
      return { countryCode: c.dialCode, phone: trimmed.slice(c.dialCode.length).trim() }
    }
  }

  return { countryCode: '+91', phone: trimmed }
}

function formatWithCountry(countryCode: string, phone: string): string {
  const trimmed = phone.trim()
  if (!trimmed) return ''
  if (trimmed.startsWith('+')) {
    return trimmed
  }
  return `${countryCode}${trimmed.replace(/\s+/g, '')}`
}

const PointOfContactFormContent: React.FC<PointOfContactFormContentProps> = ({ contact }) => {
  const updateMutation = useUpdatePointOfContactMutation()

  // Track editing state: default is saved key-value view
  const [isEditing, setIsEditing] = useState(false)

  const [email, setEmail] = useState(contact.email || '')

  const initPrimary = parsePhoneAndCountry(contact.primaryPhone)
  const [primaryCountry, setPrimaryCountry] = useState(initPrimary.countryCode)
  const [primaryPhone, setPrimaryPhone] = useState(initPrimary.phone)

  const initSecondary = parsePhoneAndCountry(contact.secondaryPhone)
  const [secondaryCountry, setSecondaryCountry] = useState(initSecondary.countryCode)
  const [secondaryPhone, setSecondaryPhone] = useState(initSecondary.phone)

  const initWhatsapp = parsePhoneAndCountry(contact.whatsappNumber)
  const [whatsappCountry, setWhatsappCountry] = useState(initWhatsapp.countryCode)
  const [whatsappNumber, setWhatsappNumber] = useState(initWhatsapp.phone)

  const initEmergency = parsePhoneAndCountry(contact.emergencyHotline)
  const [emergencyCountry, setEmergencyCountry] = useState(initEmergency.countryCode)
  const [emergencyHotline, setEmergencyHotline] = useState(initEmergency.phone)

  const [errors, setErrors] = useState<Record<string, string>>({})

  const handleStartEdit = () => {
    setEmail(contact.email || '')
    const p = parsePhoneAndCountry(contact.primaryPhone)
    setPrimaryCountry(p.countryCode)
    setPrimaryPhone(p.phone)

    const s = parsePhoneAndCountry(contact.secondaryPhone)
    setSecondaryCountry(s.countryCode)
    setSecondaryPhone(s.phone)

    const w = parsePhoneAndCountry(contact.whatsappNumber)
    setWhatsappCountry(w.countryCode)
    setWhatsappNumber(w.phone)

    const e = parsePhoneAndCountry(contact.emergencyHotline)
    setEmergencyCountry(e.countryCode)
    setEmergencyHotline(e.phone)

    setErrors({})
    setIsEditing(true)
  }

  const validate = () => {
    const errs: Record<string, string> = {}
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!email.trim()) {
      errs.email = 'Support email is required'
    } else if (email.trim().length > 255) {
      errs.email = 'Support email cannot exceed 255 characters'
    } else if (!emailRegex.test(email.trim())) {
      errs.email = 'Please enter a valid email address'
    }

    const phoneRegex = /^\+?[0-9\s-]{7,30}$/
    if (!primaryPhone.trim()) {
      errs.primaryPhone = 'Primary phone number is required'
    } else if (primaryPhone.trim().length > 30) {
      errs.primaryPhone = 'Phone number cannot exceed 30 characters'
    } else if (!phoneRegex.test(primaryPhone.trim())) {
      errs.primaryPhone = 'Please enter a valid primary phone number'
    }

    if (secondaryPhone.trim() && !phoneRegex.test(secondaryPhone.trim())) {
      errs.secondaryPhone = 'Please enter a valid secondary phone number'
    }

    if (!whatsappNumber.trim()) {
      errs.whatsappNumber = 'WhatsApp number is required'
    } else if (whatsappNumber.trim().length > 30) {
      errs.whatsappNumber = 'WhatsApp number cannot exceed 30 characters'
    } else if (!phoneRegex.test(whatsappNumber.trim())) {
      errs.whatsappNumber = 'Please enter a valid WhatsApp number'
    }

    if (emergencyHotline.trim()) {
      if (emergencyHotline.trim().length > 30) {
        errs.emergencyHotline = 'Emergency number cannot exceed 30 characters'
      } else if (!phoneRegex.test(emergencyHotline.trim())) {
        errs.emergencyHotline = 'Please enter a valid emergency hotline number'
      }
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleCancel = () => {
    setEmail(contact.email || '')
    const p = parsePhoneAndCountry(contact.primaryPhone)
    setPrimaryCountry(p.countryCode)
    setPrimaryPhone(p.phone)

    const s = parsePhoneAndCountry(contact.secondaryPhone)
    setSecondaryCountry(s.countryCode)
    setSecondaryPhone(s.phone)

    const w = parsePhoneAndCountry(contact.whatsappNumber)
    setWhatsappCountry(w.countryCode)
    setWhatsappNumber(w.phone)

    const e = parsePhoneAndCountry(contact.emergencyHotline)
    setEmergencyCountry(e.countryCode)
    setEmergencyHotline(e.phone)

    setErrors({})
    setIsEditing(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isEditing) return
    if (!validate()) return

    try {
      const finalPrimary = formatWithCountry(primaryCountry, primaryPhone)
      const finalSecondary = secondaryPhone.trim() ? formatWithCountry(secondaryCountry, secondaryPhone) : undefined
      const finalWhatsapp = formatWithCountry(whatsappCountry, whatsappNumber)
      const finalEmergency = emergencyHotline.trim() ? formatWithCountry(emergencyCountry, emergencyHotline) : undefined

      await updateMutation.mutateAsync({
        email: email.trim(),
        primaryPhone: finalPrimary,
        secondaryPhone: finalSecondary,
        whatsappNumber: finalWhatsapp,
        emergencyHotline: finalEmergency,
      })
      setIsEditing(false)
      toast.success('HireD Point of Contact configuration saved successfully')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save configuration'
      toast.error(msg)
    }
  }

  const contactItems = [
    {
      id: 'email',
      label: 'Support Email',
      value: contact.email,
      icon: Mail,
      required: true,
    },
    {
      id: 'primary-phone',
      label: 'Primary Phone',
      value: contact.primaryPhone,
      icon: Phone,
      required: true,
    },
    {
      id: 'secondary-phone',
      label: 'Secondary Phone',
      value: contact.secondaryPhone,
      icon: Phone,
    },
    {
      id: 'whatsapp',
      label: 'WhatsApp Number',
      value: contact.whatsappNumber,
      icon: MessageSquare,
      required: true,
    },
    {
      id: 'emergency',
      label: 'Emergency Hotline',
      value: contact.emergencyHotline,
      icon: ShieldAlert,
      isEmergency: true,
    },
  ]

  const hasContactInfo = Boolean(
    contact.email ||
    contact.primaryPhone ||
    contact.secondaryPhone ||
    contact.whatsappNumber ||
    contact.emergencyHotline
  )

  const inputClass =
    'h-8 sm:h-9 text-xs pl-8.5 rounded-lg bg-surface border-border text-foreground placeholder:text-foreground-muted/60 focus:border-primary focus:ring-1 focus:ring-[#6F2794]/20 transition-all'

  return (
    <div className="space-y-3.5 sm:space-y-4">
      {/* Header with Title and Top-Right Action */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div>
          <h2 className="text-sm sm:text-base font-bold text-foreground">
            HireD Point of Contact Configuration
          </h2>
          <p className="text-[11px] text-foreground-muted mt-0.5">
            Official communication channels shown to drivers and corporate partners for live dispatch and help.
          </p>
        </div>

        {!isEditing && hasContactInfo && (
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleStartEdit}
            aria-label="Edit Configuration"
            className="h-7.5 text-[11px] sm:text-xs font-medium px-2.5 rounded-lg gap-1.5 self-start sm:self-auto cursor-pointer shadow-2xs hover:shadow-xs transition-all"
          >
            <Pencil className="w-3 h-3" />
            <span>Edit Details</span>
          </Button>
        )}
      </div>

      {!isEditing ? (
        !hasContactInfo ? (
          /* Empty State when no contact channels are configured */
          <div className="border border-dashed border-border rounded-xl p-8 sm:p-10 text-center space-y-3 bg-surface-muted/15">
            <div className="w-12 h-12 rounded-2xl bg-surface-muted text-foreground-muted mx-auto flex items-center justify-center">
              <Phone className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">
                No Contact Channels Configured
              </h3>
              <p className="text-xs text-foreground-muted mt-1 max-w-md mx-auto">
                No official communication channels have been configured yet. Set up official contact numbers and email to assist drivers and corporate partners.
              </p>
            </div>
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={handleStartEdit}
              aria-label="Configure Point of Contact"
              className="rounded-lg mt-2 h-7.5 px-3 py-1 text-[11px] sm:text-xs font-medium gap-1.5 cursor-pointer shadow-2xs hover:shadow-xs transition-all"
            >
              <Pencil className="w-3 h-3" />
              <span>Configure</span>
            </Button>
          </div>
        ) : (
          /* Saved Key-Value Grid View */
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {contactItems.map((item) => {
              const Icon = item.icon
              return (
                <div
                  key={item.id}
                  className={cn(
                    'bg-surface-muted/25 hover:bg-surface-muted/40 transition-colors rounded-xl px-3 py-2.5 border border-border/60 flex items-center gap-2.5',
                    item.isEmergency && 'border-amber-500/20 bg-amber-500/[0.02]'
                  )}
                >
                  <div
                    className={cn(
                      'w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center shrink-0',
                      item.isEmergency
                        ? 'bg-amber-500/10 text-amber-600 dark:text-amber-400'
                        : 'bg-primary/10 text-primary'
                    )}
                  >
                    <Icon className="w-3.5 h-3.5" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1 leading-none">
                      <span className="text-[10px] font-semibold uppercase tracking-wider text-foreground-muted truncate">
                        {item.label}
                      </span>
                      {item.required && (
                        <span className="text-red-500 text-[10px] font-bold leading-none">*</span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-foreground mt-0.5 truncate select-all" title={item.value || undefined}>
                      {item.value || (
                        <span className="text-foreground-muted/60 font-normal italic">
                          Not configured
                        </span>
                      )}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        )
      ) : (
        /* Editable Form View */
        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 sm:gap-4">
            {/* Support Email */}
            <div>
              <label htmlFor="poc-email" className="block text-xs font-semibold text-text mb-1.5">
                Support Email <span className="text-red-500">*</span>
              </label>
              <div className="relative">
                <Mail className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
                <Input
                  id="poc-email"
                  type="email"
                  placeholder="e.g. support@hired.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value)
                    if (errors.email) setErrors((prev) => ({ ...prev, email: '' }))
                  }}
                  disabled={updateMutation.isPending}
                  className={inputClass}
                />
              </div>
              {errors.email && <p className="text-[11px] text-red-500 mt-0.5">{errors.email}</p>}
            </div>

            {/* Primary Phone */}
            <div>
              <PhoneInput
                id="poc-primary-phone"
                label="Primary Phone"
                required
                placeholder="e.g. 98470 12345"
                countryCode={primaryCountry}
                countryCodeWidth="w-28"
                onCountryCodeChange={setPrimaryCountry}
                value={primaryPhone}
                onChange={(e) => {
                  setPrimaryPhone(e.target.value)
                  if (errors.primaryPhone) setErrors((prev) => ({ ...prev, primaryPhone: '' }))
                }}
                disabled={updateMutation.isPending}
                error={errors.primaryPhone}
              />
            </div>

            {/* Secondary Phone */}
            <div>
              <PhoneInput
                id="poc-secondary-phone"
                label="Secondary Phone"
                placeholder="e.g. 484 298 7654"
                countryCode={secondaryCountry}
                countryCodeWidth="w-28"
                onCountryCodeChange={setSecondaryCountry}
                value={secondaryPhone}
                onChange={(e) => {
                  setSecondaryPhone(e.target.value)
                  if (errors.secondaryPhone) setErrors((prev) => ({ ...prev, secondaryPhone: '' }))
                }}
                disabled={updateMutation.isPending}
                error={errors.secondaryPhone}
              />
            </div>

            {/* WhatsApp Number */}
            <div>
              <PhoneInput
                id="poc-whatsapp"
                label="WhatsApp Number"
                required
                placeholder="e.g. 98470 12345"
                countryCode={whatsappCountry}
                countryCodeWidth="w-28"
                onCountryCodeChange={setWhatsappCountry}
                value={whatsappNumber}
                onChange={(e) => {
                  setWhatsappNumber(e.target.value)
                  if (errors.whatsappNumber) setErrors((prev) => ({ ...prev, whatsappNumber: '' }))
                }}
                disabled={updateMutation.isPending}
                error={errors.whatsappNumber}
              />
            </div>

            {/* Emergency Hotline */}
            <div>
              <PhoneInput
                id="poc-emergency"
                label="Emergency Hotline"
                placeholder="e.g. 98470 99999"
                countryCode={emergencyCountry}
                countryCodeWidth="w-28"
                onCountryCodeChange={setEmergencyCountry}
                value={emergencyHotline}
                onChange={(e) => {
                  setEmergencyHotline(e.target.value)
                  if (errors.emergencyHotline) setErrors((prev) => ({ ...prev, emergencyHotline: '' }))
                }}
                disabled={updateMutation.isPending}
                error={errors.emergencyHotline}
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-border">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={handleCancel}
              disabled={updateMutation.isPending}
              className="h-8 text-xs rounded-lg px-3.5 cursor-pointer"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              loading={updateMutation.isPending}
              className="h-8 text-xs rounded-lg font-semibold px-4 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5 mr-1.5" />
              Save Configuration
            </Button>
          </div>
        </form>
      )}
    </div>
  )
}

export const PointOfContactForm: React.FC = () => {
  const { data: contact, isLoading } = usePointOfContactQuery()

  return (
    <div
      data-testid="point-of-contact-card"
      className="bg-surface border border-border rounded-2xl p-3.5 sm:p-4 shadow-xs"
    >
      {isLoading ? (
        <div className="space-y-3">
          <div>
            <h2 className="text-sm sm:text-base font-bold text-foreground">
              HireD Point of Contact Configuration
            </h2>
            <p className="text-[11px] text-foreground-muted mt-0.5">
              Official communication channels shown to drivers and corporate partners for live dispatch and help.
            </p>
          </div>
          <div className="py-6 text-center text-xs text-foreground-muted">
            Loading contact configuration...
          </div>
        </div>
      ) : (
        <PointOfContactFormContent
          key={contact?.updatedAt || 'poc-default'}
          contact={
            contact || {
              email: '',
              primaryPhone: '',
              secondaryPhone: '',
              whatsappNumber: '',
              emergencyHotline: '',
              supportHours: '',
              updatedAt: '',
              updatedBy: '',
            }
          }
        />
      )}
    </div>
  )
}
