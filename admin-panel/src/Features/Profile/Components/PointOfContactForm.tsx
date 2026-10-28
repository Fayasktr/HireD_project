import React, { useState } from 'react'
import {
  Mail,
  Phone,
  MessageSquare,
  Clock,
  ShieldAlert,
  ExternalLink,
  Save,
  RotateCcw,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
import { toast } from '@/Store/UseToastStore'
import {
  usePointOfContactQuery,
  useUpdatePointOfContactMutation,
} from '../Hooks/UseProfileQueries'
import type { PointOfContactConfig } from '../Types'

interface PointOfContactFormContentProps {
  contact: PointOfContactConfig
}

const PointOfContactFormContent: React.FC<PointOfContactFormContentProps> = ({ contact }) => {
  const updateMutation = useUpdatePointOfContactMutation()

  const [email, setEmail] = useState(contact.email || '')
  const [primaryPhone, setPrimaryPhone] = useState(contact.primaryPhone || '')
  const [secondaryPhone, setSecondaryPhone] = useState(contact.secondaryPhone || '')
  const [whatsappNumber, setWhatsappNumber] = useState(contact.whatsappNumber || '')
  const [emergencyHotline, setEmergencyHotline] = useState(contact.emergencyHotline || '')
  const [supportHours, setSupportHours] = useState(contact.supportHours || '24/7 Dedicated Ops Desk')

  const [errors, setErrors] = useState<Record<string, string>>({})
  const [isDirty, setIsDirty] = useState(false)

  const validate = () => {
    const errs: Record<string, string> = {}
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!email.trim()) {
      errs.email = 'Support email is required'
    } else if (!emailRegex.test(email.trim())) {
      errs.email = 'Please enter a valid email address'
    }

    const phoneRegex = /^\+?[0-9\s-]{7,15}$/
    if (!primaryPhone.trim()) {
      errs.primaryPhone = 'Primary phone number is required'
    } else if (!phoneRegex.test(primaryPhone.trim())) {
      errs.primaryPhone = 'Please enter a valid primary phone number'
    }

    if (secondaryPhone.trim() && !phoneRegex.test(secondaryPhone.trim())) {
      errs.secondaryPhone = 'Please enter a valid secondary phone number'
    }

    if (!whatsappNumber.trim()) {
      errs.whatsappNumber = 'WhatsApp number is required'
    } else if (!phoneRegex.test(whatsappNumber.trim())) {
      errs.whatsappNumber = 'Please enter a valid WhatsApp number'
    }

    if (emergencyHotline.trim() && !phoneRegex.test(emergencyHotline.trim())) {
      errs.emergencyHotline = 'Please enter a valid emergency hotline number'
    }

    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleReset = () => {
    setEmail(contact.email || '')
    setPrimaryPhone(contact.primaryPhone || '')
    setSecondaryPhone(contact.secondaryPhone || '')
    setWhatsappNumber(contact.whatsappNumber || '')
    setEmergencyHotline(contact.emergencyHotline || '')
    setSupportHours(contact.supportHours || '24/7 Dedicated Ops Desk')
    setIsDirty(false)
    setErrors({})
    toast.info('Form reverted to latest saved configuration')
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    try {
      await updateMutation.mutateAsync({
        email: email.trim(),
        primaryPhone: primaryPhone.trim(),
        secondaryPhone: secondaryPhone.trim() || undefined,
        whatsappNumber: whatsappNumber.trim(),
        emergencyHotline: emergencyHotline.trim() || undefined,
        supportHours: supportHours.trim() || '24/7 Dedicated Ops Desk',
      })
      setIsDirty(false)
      toast.success('HireD Point of Contact configuration saved successfully')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save configuration'
      toast.error(msg)
    }
  }

  const cleanWhatsappDigits = whatsappNumber.replace(/[^0-9]/g, '')

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-5">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {/* Email */}
        <div>
          <label htmlFor="poc-email" className="block text-xs font-semibold text-foreground mb-1">
            Official Support Email <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-email"
              type="email"
              placeholder="e.g. support@hired.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                setIsDirty(true)
                if (errors.email) setErrors((prev) => ({ ...prev, email: '' }))
              }}
              disabled={updateMutation.isPending}
              className="pl-9"
            />
          </div>
          {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
          <p className="text-[11px] text-foreground-muted mt-1">
            Incoming corporate support tickets and invoice inquiries will route to this inbox.
          </p>
        </div>

        {/* Primary Phone */}
        <div>
          <label htmlFor="poc-primary-phone" className="block text-xs font-semibold text-foreground mb-1">
            Primary Hotline / Support Phone <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-primary-phone"
              type="tel"
              placeholder="e.g. +91 98470 12345"
              value={primaryPhone}
              onChange={(e) => {
                setPrimaryPhone(e.target.value)
                setIsDirty(true)
                if (errors.primaryPhone) setErrors((prev) => ({ ...prev, primaryPhone: '' }))
              }}
              disabled={updateMutation.isPending}
              className="pl-9"
            />
          </div>
          {errors.primaryPhone && <p className="text-xs text-red-500 mt-1">{errors.primaryPhone}</p>}
          <p className="text-[11px] text-foreground-muted mt-1">
            Displayed in Driver mobile app Help & Support screen for click-to-dial.
          </p>
        </div>

        {/* Secondary Phone */}
        <div>
          <label htmlFor="poc-secondary-phone" className="block text-xs font-semibold text-foreground mb-1">
            Secondary / Operations Phone (Optional)
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-secondary-phone"
              type="tel"
              placeholder="e.g. +91 484 298 7654"
              value={secondaryPhone}
              onChange={(e) => {
                setSecondaryPhone(e.target.value)
                setIsDirty(true)
                if (errors.secondaryPhone) setErrors((prev) => ({ ...prev, secondaryPhone: '' }))
              }}
              disabled={updateMutation.isPending}
              className="pl-9"
            />
          </div>
          {errors.secondaryPhone && (
            <p className="text-xs text-red-500 mt-1">{errors.secondaryPhone}</p>
          )}
          <p className="text-[11px] text-foreground-muted mt-1">
            Alternate landline or regional dispatch desk number.
          </p>
        </div>

        {/* WhatsApp Number */}
        <div>
          <label htmlFor="poc-whatsapp" className="block text-xs font-semibold text-foreground mb-1">
            Official WhatsApp Operations Number <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <MessageSquare className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-whatsapp"
              type="tel"
              placeholder="e.g. +91 98470 12345"
              value={whatsappNumber}
              onChange={(e) => {
                setWhatsappNumber(e.target.value)
                setIsDirty(true)
                if (errors.whatsappNumber) setErrors((prev) => ({ ...prev, whatsappNumber: '' }))
              }}
              disabled={updateMutation.isPending}
              className="pl-9"
            />
          </div>
          {errors.whatsappNumber && (
            <p className="text-xs text-red-500 mt-1">{errors.whatsappNumber}</p>
          )}
          <div className="flex items-center justify-between text-[11px] text-foreground-muted mt-1">
            <span>Used by drivers and partners for live WhatsApp support.</span>
            {cleanWhatsappDigits.length >= 7 && (
              <a
                href={`https://wa.me/${cleanWhatsappDigits}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-primary hover:underline font-medium"
              >
                <ExternalLink className="w-3 h-3" />
                Test WhatsApp Link
              </a>
            )}
          </div>
        </div>

        {/* Emergency Hotline */}
        <div>
          <label htmlFor="poc-emergency" className="block text-xs font-semibold text-foreground mb-1">
            Emergency On-Call Hotline (SOS Escalations)
          </label>
          <div className="relative">
            <ShieldAlert className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-emergency"
              type="tel"
              placeholder="e.g. +91 98470 99999"
              value={emergencyHotline}
              onChange={(e) => {
                setEmergencyHotline(e.target.value)
                setIsDirty(true)
                if (errors.emergencyHotline) setErrors((prev) => ({ ...prev, emergencyHotline: '' }))
              }}
              disabled={updateMutation.isPending}
              className="pl-9"
            />
          </div>
          {errors.emergencyHotline && (
            <p className="text-xs text-red-500 mt-1">{errors.emergencyHotline}</p>
          )}
          <p className="text-[11px] text-foreground-muted mt-1">
            Dedicated emergency support number for active transit accidents or breakdowns.
          </p>
        </div>

        {/* Support Hours */}
        <div>
          <label htmlFor="poc-hours" className="block text-xs font-semibold text-foreground mb-1">
            Operational Desk Coverage Hours
          </label>
          <div className="relative">
            <Clock className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-hours"
              placeholder="e.g. 24/7 Dedicated Ops Desk"
              value={supportHours}
              onChange={(e) => {
                setSupportHours(e.target.value)
                setIsDirty(true)
              }}
              disabled={updateMutation.isPending}
              className="pl-9"
            />
          </div>
          <p className="text-[11px] text-foreground-muted mt-1">
            Standard operating availability displayed on invoices and partner portal.
          </p>
        </div>
      </div>

      {/* Footer info & buttons */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-border">
        <p className="text-xs text-foreground-muted">
          {contact?.updatedAt
            ? `Last updated on ${new Date(contact.updatedAt).toLocaleDateString()} at ${new Date(contact.updatedAt).toLocaleTimeString()}`
            : 'Configure official contact credentials'}
        </p>

        <div className="flex items-center gap-3 w-full sm:w-auto justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={handleReset}
            disabled={!isDirty || updateMutation.isPending}
          >
            <RotateCcw className="w-4 h-4 mr-1.5" />
            Reset
          </Button>
          <Button
            type="submit"
            variant="primary"
            loading={updateMutation.isPending}
          >
            <Save className="w-4 h-4 mr-1.5" />
            Save Configuration
          </Button>
        </div>
      </div>
    </form>
  )
}

export const PointOfContactForm: React.FC = () => {
  const { data: contact, isLoading } = usePointOfContactQuery()

  return (
    <div className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-5">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-base font-bold text-foreground">
            HireD Point of Contact Configuration
          </h2>
        </div>
        <p className="text-xs text-foreground-muted mt-0.5">
          Configure official company communication channels for drivers, corporate partners, and customer support desks.
        </p>
      </div>

      {isLoading || !contact ? (
        <div className="py-8 text-center text-sm text-foreground-muted">
          Loading contact configuration...
        </div>
      ) : (
        <PointOfContactFormContent
          key={contact.updatedAt || 'poc-default'}
          contact={contact}
        />
      )}
    </div>
  )
}
