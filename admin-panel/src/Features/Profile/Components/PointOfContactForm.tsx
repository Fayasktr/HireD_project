import React, { useState, useEffect } from 'react'
import {
  Mail,
  Phone,
  MessageSquare,
  Clock,
  ShieldAlert,
  Save,
  Pencil,
} from 'lucide-react'
import { Button } from '@/Components/Ui/Button'
import { Input } from '@/Components/Ui/Input'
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

const PointOfContactFormContent: React.FC<PointOfContactFormContentProps> = ({ contact }) => {
  const updateMutation = useUpdatePointOfContactMutation()

  // Track editing state: initially non-editable (saved/grayed out)
  const [isEditing, setIsEditing] = useState(false)

  const [email, setEmail] = useState(contact.email || '')
  const [primaryPhone, setPrimaryPhone] = useState(contact.primaryPhone || '')
  const [secondaryPhone, setSecondaryPhone] = useState(contact.secondaryPhone || '')
  const [whatsappNumber, setWhatsappNumber] = useState(contact.whatsappNumber || '')
  const [emergencyHotline, setEmergencyHotline] = useState(contact.emergencyHotline || '')
  const [supportHours, setSupportHours] = useState(contact.supportHours || '24/7 Dedicated Ops Desk')

  const [errors, setErrors] = useState<Record<string, string>>({})

  // Keep form fields synced if contact updates from server
  useEffect(() => {
    if (!isEditing) {
      setEmail(contact.email || '')
      setPrimaryPhone(contact.primaryPhone || '')
      setSecondaryPhone(contact.secondaryPhone || '')
      setWhatsappNumber(contact.whatsappNumber || '')
      setEmergencyHotline(contact.emergencyHotline || '')
      setSupportHours(contact.supportHours || '24/7 Dedicated Ops Desk')
    }
  }, [contact, isEditing])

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

  const handleCancel = () => {
    setEmail(contact.email || '')
    setPrimaryPhone(contact.primaryPhone || '')
    setSecondaryPhone(contact.secondaryPhone || '')
    setWhatsappNumber(contact.whatsappNumber || '')
    setEmergencyHotline(contact.emergencyHotline || '')
    setSupportHours(contact.supportHours || '24/7 Dedicated Ops Desk')
    setErrors({})
    setIsEditing(false)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!isEditing) return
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
      setIsEditing(false)
      toast.success('HireD Point of Contact configuration saved successfully')
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Failed to save configuration'
      toast.error(msg)
    }
  }

  const inputClass = cn(
    'pl-10 rounded-xl transition-all',
    !isEditing
      ? 'bg-slate-100/80 border-slate-200 text-slate-700 cursor-not-allowed select-none'
      : 'bg-white border-slate-300 text-slate-900 focus:ring-2 focus:ring-[#6F2794]/20'
  )

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Support Email */}
        <div>
          <label htmlFor="poc-email" className="block text-xs font-semibold text-foreground mb-1.5">
            Support Email <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-email"
              type="email"
              placeholder="e.g. support@hired.com"
              value={email}
              onChange={(e) => {
                setEmail(e.target.value)
                if (errors.email) setErrors((prev) => ({ ...prev, email: '' }))
              }}
              disabled={!isEditing || updateMutation.isPending}
              className={inputClass}
            />
          </div>
          {errors.email && <p className="text-xs text-red-500 mt-1">{errors.email}</p>}
        </div>

        {/* Primary Phone */}
        <div>
          <label htmlFor="poc-primary-phone" className="block text-xs font-semibold text-foreground mb-1.5">
            Primary Phone <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-primary-phone"
              type="tel"
              placeholder="e.g. +91 98470 12345"
              value={primaryPhone}
              onChange={(e) => {
                setPrimaryPhone(e.target.value)
                if (errors.primaryPhone) setErrors((prev) => ({ ...prev, primaryPhone: '' }))
              }}
              disabled={!isEditing || updateMutation.isPending}
              className={inputClass}
            />
          </div>
          {errors.primaryPhone && <p className="text-xs text-red-500 mt-1">{errors.primaryPhone}</p>}
        </div>

        {/* Secondary Phone */}
        <div>
          <label htmlFor="poc-secondary-phone" className="block text-xs font-semibold text-foreground mb-1.5">
            Secondary Phone
          </label>
          <div className="relative">
            <Phone className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-secondary-phone"
              type="tel"
              placeholder="e.g. +91 484 298 7654"
              value={secondaryPhone}
              onChange={(e) => {
                setSecondaryPhone(e.target.value)
                if (errors.secondaryPhone) setErrors((prev) => ({ ...prev, secondaryPhone: '' }))
              }}
              disabled={!isEditing || updateMutation.isPending}
              className={inputClass}
            />
          </div>
          {errors.secondaryPhone && (
            <p className="text-xs text-red-500 mt-1">{errors.secondaryPhone}</p>
          )}
        </div>

        {/* WhatsApp Number */}
        <div>
          <label htmlFor="poc-whatsapp" className="block text-xs font-semibold text-foreground mb-1.5">
            WhatsApp Number <span className="text-red-500">*</span>
          </label>
          <div className="relative">
            <MessageSquare className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-whatsapp"
              type="tel"
              placeholder="e.g. +91 98470 12345"
              value={whatsappNumber}
              onChange={(e) => {
                setWhatsappNumber(e.target.value)
                if (errors.whatsappNumber) setErrors((prev) => ({ ...prev, whatsappNumber: '' }))
              }}
              disabled={!isEditing || updateMutation.isPending}
              className={inputClass}
            />
          </div>
          {errors.whatsappNumber && (
            <p className="text-xs text-red-500 mt-1">{errors.whatsappNumber}</p>
          )}
        </div>

        {/* Emergency Hotline */}
        <div>
          <label htmlFor="poc-emergency" className="block text-xs font-semibold text-foreground mb-1.5">
            Emergency Hotline
          </label>
          <div className="relative">
            <ShieldAlert className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-emergency"
              type="tel"
              placeholder="e.g. +91 98470 99999"
              value={emergencyHotline}
              onChange={(e) => {
                setEmergencyHotline(e.target.value)
                if (errors.emergencyHotline) setErrors((prev) => ({ ...prev, emergencyHotline: '' }))
              }}
              disabled={!isEditing || updateMutation.isPending}
              className={inputClass}
            />
          </div>
          {errors.emergencyHotline && (
            <p className="text-xs text-red-500 mt-1">{errors.emergencyHotline}</p>
          )}
        </div>

        {/* Support Hours */}
        <div>
          <label htmlFor="poc-hours" className="block text-xs font-semibold text-foreground mb-1.5">
            Support Hours
          </label>
          <div className="relative">
            <Clock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-foreground-muted" />
            <Input
              id="poc-hours"
              placeholder="e.g. 24/7 Dedicated Ops Desk"
              value={supportHours}
              onChange={(e) => {
                setSupportHours(e.target.value)
              }}
              disabled={!isEditing || updateMutation.isPending}
              className={inputClass}
            />
          </div>
        </div>
      </div>

      {/* Footer Actions */}
      <div className="flex items-center justify-end gap-3 pt-5 border-t border-border">
        {isEditing ? (
          <>
            <Button
              type="button"
              variant="secondary"
              onClick={handleCancel}
              disabled={updateMutation.isPending}
              className="rounded-xl px-4"
            >
              Cancel
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={updateMutation.isPending}
              className="rounded-xl font-semibold px-5"
            >
              <Save className="w-4 h-4 mr-1.5" />
              Save Configuration
            </Button>
          </>
        ) : (
          <Button
            type="button"
            variant="primary"
            onClick={() => setIsEditing(true)}
            className="rounded-xl font-semibold px-5"
          >
            <Pencil className="w-4 h-4 mr-1.5" />
            Edit Configuration
          </Button>
        )}
      </div>
    </form>
  )
}

export const PointOfContactForm: React.FC = () => {
  const { data: contact, isLoading } = usePointOfContactQuery()

  return (
    <div className="bg-surface border border-border rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
      <div>
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-bold text-foreground">
            HireD Point of Contact Configuration
          </h2>
        </div>
        <p className="text-xs text-foreground-muted mt-1">
          Official communication channels shown to drivers and corporate partners for live dispatch and help.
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
