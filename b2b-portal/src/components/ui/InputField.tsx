import React, { forwardRef } from 'react';
import { AlertCircle } from 'lucide-react';

export interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label: string;
  rightLabel?: React.ReactNode;
  prefixIcon?: React.ReactNode;
  suffixAction?: React.ReactNode;
  helperText?: string;
  helperIcon?: React.ReactNode;
  error?: string | null;
  readOnlyStyle?: boolean;
}

export const InputField = forwardRef<HTMLInputElement, InputFieldProps>(
  (
    {
      id,
      label,
      rightLabel,
      prefixIcon,
      suffixAction,
      helperText,
      helperIcon,
      error,
      readOnlyStyle = false,
      className = '',
      ...props
    },
    ref
  ) => {
    const inputId = id || `input-${label.toLowerCase().replace(/\s+/g, '-')}`;

    return (
      <div className={`form-group ${className}`}>
        <div className="form-label-row">
          <label htmlFor={inputId} className="form-label">
            {label}
          </label>
          {rightLabel}
        </div>
        <div
          className={`input-wrapper ${readOnlyStyle ? 'input-readonly-style' : ''} ${
            error ? 'input-has-error' : ''
          }`}
        >
          {prefixIcon && <span className="input-prefix-icon">{prefixIcon}</span>}
          <input
            ref={ref}
            id={inputId}
            className="form-input"
            aria-invalid={!!error}
            aria-describedby={
              error
                ? `${inputId}-error`
                : helperText
                ? `${inputId}-hint`
                : undefined
            }
            {...props}
          />
          {suffixAction && <span className="input-suffix-action">{suffixAction}</span>}
        </div>

        {helperText && !error && (
          <div id={`${inputId}-hint`} className="form-helper-text">
            {helperIcon && <span className="helper-icon">{helperIcon}</span>}
            <span>{helperText}</span>
          </div>
        )}

        {error && (
          <div id={`${inputId}-error`} className="form-helper-text form-helper-error" role="alert">
            <AlertCircle size={13} className="helper-error-icon" />
            <span>{error}</span>
          </div>
        )}
      </div>
    );
  }
);

InputField.displayName = 'InputField';
