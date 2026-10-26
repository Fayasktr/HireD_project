import { useState, type FormEvent } from 'react'
import { Lock, Eye, EyeOff, Check, X } from 'lucide-react'
import { Modal, Button, Input, Alert } from '@/Components/Ui'
import { authApi } from '@/Features/Auth/Api/AuthApi'
import { toast } from '@/Store/UseToastStore'
import { validatePasswordRules } from '@/Features/Auth/Utils/PasswordRules'
import type { ApiError } from '@/Lib/Http/Errors'

export interface ChangePasswordModalProps {
  isOpen: boolean
  onClose: () => void
}

export function ChangePasswordModal({ isOpen, onClose }: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState('')
  const [newPassword, setNewPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')

  const [showCurrent, setShowCurrent] = useState(false)
  const [showNew, setShowNew] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)

  const [currentError, setCurrentError] = useState<string | null>(null)
  const [newError, setNewError] = useState<string | null>(null)
  const [confirmError, setConfirmError] = useState<string | null>(null)
  const [apiError, setApiError] = useState<string | null>(null)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  const validation = validatePasswordRules(newPassword)

  function resetForm() {
    setCurrentPassword('')
    setNewPassword('')
    setConfirmPassword('')
    setCurrentError(null)
    setNewError(null)
    setConfirmError(null)
    setApiError(null)
    setSuccessMessage(null)
    setIsSubmitting(false)
  }

  function handleClose() {
    resetForm()
    onClose()
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    if (isSubmitting) return

    setApiError(null)
    setCurrentError(null)
    setNewError(null)
    setConfirmError(null)

    let hasError = false

    if (!currentPassword) {
      setCurrentError('Current password is required')
      hasError = true
    }

    if (!newPassword) {
      setNewError('New password is required')
      hasError = true
    } else if (!validation.isValid) {
      setNewError('Password does not meet all requirements')
      hasError = true
    }

    if (!confirmPassword) {
      setConfirmError('Please confirm your new password')
      hasError = true
    } else if (newPassword !== confirmPassword) {
      setConfirmError('Passwords do not match')
      hasError = true
    }

    if (hasError) {
      toast.warning('Please review and correct the highlighted fields before submitting.')
      return
    }

    try {
      setIsSubmitting(true)
      const res = await authApi.changePassword({ currentPassword, newPassword })
      toast.edit(res.message || 'Password changed successfully.')
      setSuccessMessage(res.message || 'Password changed successfully.')
    } catch (err) {
      const apiErr = err as ApiError
      if (apiErr.code === 'INVALID_CURRENT_PASSWORD') {
        setCurrentError('Current password is incorrect.')
        toast.error('Current password is incorrect.')
      } else {
        const msg = apiErr.message || 'Failed to change password. Please try again.'
        setApiError(msg)
        toast.error(msg)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Change Password"
      description="Update your admin account password."
    >
      {successMessage ? (
        <div className="space-y-5 py-2">
          <Alert variant="success">{successMessage}</Alert>
          <div className="flex justify-end">
            <Button variant="primary" onClick={handleClose}>
              Done
            </Button>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
          {apiError && <Alert variant="error">{apiError}</Alert>}

          {/* Current Password */}
          <Input
            label="Current Password"
            type={showCurrent ? 'text' : 'password'}
            autoComplete="current-password"
            placeholder="Enter current password"
            value={currentPassword}
            onChange={(e) => {
              setCurrentPassword(e.target.value)
              if (currentError) setCurrentError(null)
              if (apiError) setApiError(null)
            }}
            error={currentError || undefined}
            leftIcon={<Lock className="h-4 w-4" />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowCurrent(!showCurrent)}
                className="text-text-muted hover:text-text cursor-pointer p-1"
                aria-label={showCurrent ? 'Hide current password' : 'Show current password'}
              >
                {showCurrent ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          {/* New Password */}
          <Input
            label="New Password"
            type={showNew ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Enter new password"
            value={newPassword}
            onChange={(e) => {
              setNewPassword(e.target.value)
              if (newError) setNewError(null)
              if (apiError) setApiError(null)
            }}
            error={newError || undefined}
            leftIcon={<Lock className="h-4 w-4" />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowNew(!showNew)}
                className="text-text-muted hover:text-text cursor-pointer p-1"
                aria-label={showNew ? 'Hide new password' : 'Show new password'}
              >
                {showNew ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          {/* Live Checklist */}
          <div className="rounded-xl bg-page p-3 border border-border space-y-1.5 text-xs">
            <p className="font-semibold text-text-muted uppercase tracking-wider text-[11px]">
              Password Requirements
            </p>
            <div
              className={`flex items-center gap-2 ${
                validation.hasMinLength ? 'text-success-text font-medium' : 'text-text-muted'
              }`}
            >
              {validation.hasMinLength ? (
                <Check className="h-3.5 w-3.5 text-success-text shrink-0" />
              ) : (
                <X className="h-3.5 w-3.5 text-text-muted shrink-0" />
              )}
              <span>At least 8 characters</span>
            </div>
            <div
              className={`flex items-center gap-2 ${
                validation.hasNumber ? 'text-success-text font-medium' : 'text-text-muted'
              }`}
            >
              {validation.hasNumber ? (
                <Check className="h-3.5 w-3.5 text-success-text shrink-0" />
              ) : (
                <X className="h-3.5 w-3.5 text-text-muted shrink-0" />
              )}
              <span>At least 1 number</span>
            </div>
            <div
              className={`flex items-center gap-2 ${
                validation.hasSymbol ? 'text-success-text font-medium' : 'text-text-muted'
              }`}
            >
              {validation.hasSymbol ? (
                <Check className="h-3.5 w-3.5 text-success-text shrink-0" />
              ) : (
                <X className="h-3.5 w-3.5 text-text-muted shrink-0" />
              )}
              <span>At least 1 symbol</span>
            </div>
          </div>

          {/* Confirm Password */}
          <Input
            label="Confirm New Password"
            type={showConfirm ? 'text' : 'password'}
            autoComplete="new-password"
            placeholder="Confirm new password"
            value={confirmPassword}
            onChange={(e) => {
              setConfirmPassword(e.target.value)
              if (confirmError) setConfirmError(null)
              if (apiError) setApiError(null)
            }}
            error={confirmError || undefined}
            leftIcon={<Lock className="h-4 w-4" />}
            rightElement={
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="text-text-muted hover:text-text cursor-pointer p-1"
                aria-label={showConfirm ? 'Hide confirm password' : 'Show confirm password'}
              >
                {showConfirm ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            }
          />

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-border mt-5">
            <Button variant="secondary" onClick={handleClose} disabled={isSubmitting}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={isSubmitting}>
              Change Password
            </Button>
          </div>
        </form>
      )}
    </Modal>
  )
}
