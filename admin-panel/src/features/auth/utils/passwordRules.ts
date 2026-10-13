export interface PasswordValidation {
  hasMinLength: boolean
  hasNumber: boolean
  hasSymbol: boolean
  isValid: boolean
}

export function validatePasswordRules(password: string): PasswordValidation {
  const hasMinLength = password.length >= 8
  const hasNumber = /[0-9]/.test(password)
  const hasSymbol = /[^A-Za-z0-9]/.test(password)
  const isValid = hasMinLength && hasNumber && hasSymbol

  return {
    hasMinLength,
    hasNumber,
    hasSymbol,
    isValid,
  }
}
