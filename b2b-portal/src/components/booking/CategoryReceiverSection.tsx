import React, { useState } from 'react';
import { User, AlertCircle, ChevronDown, Mail, Plus, X } from 'lucide-react';
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';
import { TRIP_CATEGORY_META, type B2BTripCategory } from '@/constants/tripCategories';

const MAX_ADDITIONAL_PHONES = 3;

interface CountryOption {
  iso: CountryCode;
  dialCode: string;
  flag: string;
  name: string;
}

function isoToFlagEmoji(iso: string): string {
  return iso
    .toUpperCase()
    .replace(/./g, (char) => String.fromCodePoint(127397 + char.charCodeAt(0)));
}

const regionDisplayNames =
  typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function'
    ? new Intl.DisplayNames(['en'], { type: 'region' })
    : null;

const COUNTRY_OPTIONS: CountryOption[] = (() => {
  const options = getCountries().map((iso) => ({
    iso,
    dialCode: `+${getCountryCallingCode(iso)}`,
    flag: isoToFlagEmoji(iso),
    name: regionDisplayNames?.of(iso) ?? iso,
  }));

  options.sort((a, b) => {
    if (a.iso === 'IN') return -1;
    if (b.iso === 'IN') return 1;
    return a.name.localeCompare(b.name);
  });

  return options;
})();

const COUNTRY_BY_ISO = new Map<CountryCode, CountryOption>(
  COUNTRY_OPTIONS.map((opt) => [opt.iso, opt])
);

const DIAL_CODE_TO_DEFAULT_ISO = [...COUNTRY_OPTIONS]
  .sort((a, b) => b.dialCode.length - a.dialCode.length)
  .map((opt) => ({ dialCode: opt.dialCode, iso: opt.iso }));

function splitPhoneValue(
  phone: string,
  preferredIso: CountryCode
): { iso: CountryCode; dialCode: string; localNumber: string } {
  const preferred = COUNTRY_BY_ISO.get(preferredIso) ?? COUNTRY_BY_ISO.get('IN')!;
  const trimmed = phone.trim();
  if (!trimmed) {
    return { iso: preferred.iso, dialCode: preferred.dialCode, localNumber: '' };
  }

  // Keep preferred ISO when it matches the phone prefix (handles shared dial codes like +1)
  if (trimmed.startsWith(preferred.dialCode)) {
    return {
      iso: preferred.iso,
      dialCode: preferred.dialCode,
      localNumber: trimmed.slice(preferred.dialCode.length).replace(/[^\d]/g, ''),
    };
  }

  const parsed = parsePhoneNumberFromString(trimmed);
  if (parsed?.country) {
    const matchedOpt = COUNTRY_BY_ISO.get(parsed.country);
    if (matchedOpt) {
      return {
        iso: matchedOpt.iso,
        dialCode: matchedOpt.dialCode,
        localNumber: parsed.nationalNumber,
      };
    }
  }

  const matchedPrefix = DIAL_CODE_TO_DEFAULT_ISO.find((item) =>
    trimmed.startsWith(item.dialCode)
  );
  if (matchedPrefix) {
    return {
      iso: matchedPrefix.iso,
      dialCode: matchedPrefix.dialCode,
      localNumber: trimmed.slice(matchedPrefix.dialCode.length).replace(/[^\d]/g, ''),
    };
  }

  return {
    iso: preferred.iso,
    dialCode: preferred.dialCode,
    localNumber: trimmed.replace(/[^\d]/g, ''),
  };
}

interface InternationalPhoneInputProps {
  id: string;
  selectAriaLabel: string;
  value: string;
  onChange: (val: string) => void;
  hasError?: boolean;
  placeholder?: string;
}

const InternationalPhoneInput: React.FC<InternationalPhoneInputProps> = ({
  id,
  selectAriaLabel,
  value,
  onChange,
  hasError = false,
  placeholder = '9845011223',
}) => {
  const [selectedIso, setSelectedIso] = useState<CountryCode>('IN');
  const parsedPhone = splitPhoneValue(value, selectedIso);
  const selectedCountry = COUNTRY_BY_ISO.get(parsedPhone.iso) ?? COUNTRY_BY_ISO.get('IN')!;

  const handleCountryIsoChange = (nextIso: CountryCode) => {
    setSelectedIso(nextIso);
    const nextOpt = COUNTRY_BY_ISO.get(nextIso);
    if (nextOpt && parsedPhone.localNumber) {
      onChange(`${nextOpt.dialCode}${parsedPhone.localNumber}`);
    }
  };

  const handleLocalNumberChange = (rawDigits: string) => {
    const trimmed = rawDigits.trim();
    if (trimmed.startsWith('+')) {
      const parsed = splitPhoneValue(trimmed, parsedPhone.iso);
      setSelectedIso(parsed.iso);
      onChange(parsed.localNumber ? `${parsed.dialCode}${parsed.localNumber}` : '');
      return;
    }
    const cleaned = rawDigits.replace(/[^\d]/g, '');
    onChange(cleaned ? `${parsedPhone.dialCode}${cleaned}` : '');
  };

  return (
    <div className={`form-input-container phone-input-container ${hasError ? 'has-error' : ''}`}>
      <div className="country-code-picker">
        <span className="country-code-display" aria-hidden="true">
          {selectedCountry.flag} {selectedCountry.dialCode}
        </span>
        <ChevronDown size={12} className="text-slate-400 shrink-0 pointer-events-none" aria-hidden="true" />
        <select
          aria-label={selectAriaLabel}
          value={parsedPhone.iso}
          onChange={(e) => handleCountryIsoChange(e.target.value as CountryCode)}
          className="country-code-select"
        >
          {COUNTRY_OPTIONS.map((opt) => (
            <option key={opt.iso} value={opt.iso}>
              {opt.flag} {opt.dialCode} ({opt.name})
            </option>
          ))}
        </select>
      </div>
      <input
        id={id}
        type="tel"
        inputMode="numeric"
        maxLength={15}
        value={parsedPhone.localNumber}
        onChange={(e) => handleLocalNumberChange(e.target.value)}
        placeholder={placeholder}
        className="phone-local-input font-medium"
      />
    </div>
  );
};

export interface CategoryReceiverSectionProps {
  category: B2BTripCategory;
  contactName: string;
  onContactNameChange: (val: string) => void;
  contactNameError?: string;
  contactPhone: string;
  onContactPhoneChange: (val: string) => void;
  contactPhoneError?: string;
  additionalPhones?: string[];
  onAdditionalPhonesChange?: (phones: string[]) => void;
  additionalPhonesError?: string;
  contactEmail?: string;
  onContactEmailChange?: (val: string) => void;
  contactEmailError?: string;
}

/**
 * Mandatory Receiver / Yard Receiver Contact card (FR-802, FR-832, FR-1107).
 * Supports primary contactName/contactPhone plus optional additionalPhones & contactEmail.
 */
export const CategoryReceiverSection: React.FC<CategoryReceiverSectionProps> = ({
  category,
  contactName,
  onContactNameChange,
  contactNameError,
  contactPhone,
  onContactPhoneChange,
  contactPhoneError,
  additionalPhones = [],
  onAdditionalPhonesChange,
  additionalPhonesError,
  contactEmail = '',
  onContactEmailChange,
  contactEmailError,
}) => {
  const meta = TRIP_CATEGORY_META[category];

  const handleAddPhone = () => {
    if (!onAdditionalPhonesChange || additionalPhones.length >= MAX_ADDITIONAL_PHONES) return;
    onAdditionalPhonesChange([...additionalPhones, '']);
  };

  const handleUpdateAdditionalPhone = (index: number, val: string) => {
    if (!onAdditionalPhonesChange) return;
    const next = [...additionalPhones];
    next[index] = val;
    onAdditionalPhonesChange(next);
  };

  const handleRemoveAdditionalPhone = (index: number) => {
    if (!onAdditionalPhonesChange) return;
    onAdditionalPhonesChange(additionalPhones.filter((_, i) => i !== index));
  };

  return (
    <section className="booking-section-card" aria-labelledby="section-receiver-contact-title">
      <div className="booking-section-header">
        <div>
          <h2 id="section-receiver-contact-title" className="booking-section-title">
            2. {meta.contactTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{meta.contactSubtitle}</p>
        </div>
      </div>

      <div className="booking-section-body">
        <div className="booking-fields-grid-2">
          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="receiver-contact-name-input" className="form-field-label">
                <span>CONTACT PERSON NAME</span>
                <span className="required-star">*</span>
              </label>
            </div>
            <div className={`form-input-container ${contactNameError ? 'has-error' : ''}`}>
              <User
                size={15}
                className={contactNameError ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'}
              />
              <input
                id="receiver-contact-name-input"
                type="text"
                maxLength={150}
                value={contactName}
                onChange={(e) => onContactNameChange(e.target.value)}
                placeholder={meta.contactNamePlaceholder}
                className="font-medium"
              />
            </div>
            {contactNameError && (
              <p className="field-error-message">
                <AlertCircle size={12} /> {contactNameError}
              </p>
            )}
          </div>

          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="receiver-contact-phone-input" className="form-field-label">
                <span>CONTACT PHONE NUMBER</span>
                <span className="required-star">*</span>
              </label>
            </div>
            <InternationalPhoneInput
              id="receiver-contact-phone-input"
              selectAriaLabel="Country code"
              value={contactPhone}
              onChange={onContactPhoneChange}
              hasError={Boolean(contactPhoneError)}
            />
            {contactPhoneError && (
              <p className="field-error-message">
                <AlertCircle size={12} /> {contactPhoneError}
              </p>
            )}
            {onAdditionalPhonesChange && additionalPhones.length < MAX_ADDITIONAL_PHONES && (
              <button
                type="button"
                onClick={handleAddPhone}
                className="mt-1.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-[#6F2794] hover:text-[#581c78] cursor-pointer w-fit"
              >
                <Plus size={12} />
                Add alternate phone
              </button>
            )}
          </div>
        </div>

        {(additionalPhones.length > 0 || onContactEmailChange) && (
          <div className="mt-3 pt-3 border-t border-slate-100 space-y-3">
            {additionalPhones.length > 0 && (
              <div className="space-y-2">
                <div className="form-field-label">
                  <span>ALTERNATE PHONE NUMBERS</span>
                  <span className="text-[11px] font-medium text-slate-400 ml-1.5">Optional</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {additionalPhones.map((phoneVal, idx) => (
                    <div key={idx} className="flex items-center gap-1.5">
                      <div className="flex-1 min-w-0">
                        <InternationalPhoneInput
                          id={`receiver-alt-phone-input-${idx}`}
                          selectAriaLabel={`Alternate phone ${idx + 1} country code`}
                          value={phoneVal}
                          onChange={(val) => handleUpdateAdditionalPhone(idx, val)}
                          hasError={Boolean(additionalPhonesError)}
                          placeholder={`Alternate #${idx + 1}`}
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => handleRemoveAdditionalPhone(idx)}
                        aria-label={`Remove alternate phone ${idx + 1}`}
                        className="p-2 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer shrink-0"
                      >
                        <X size={14} />
                      </button>
                    </div>
                  ))}
                </div>
                {additionalPhonesError && (
                  <p className="field-error-message">
                    <AlertCircle size={12} /> {additionalPhonesError}
                  </p>
                )}
              </div>
            )}

            {onContactEmailChange && (
              <div className="form-field-group sm:max-w-md">
                <div className="form-field-header">
                  <label htmlFor="receiver-contact-email-input" className="form-field-label">
                    <span>CONTACT EMAIL</span>
                    <span className="text-[11px] font-medium text-slate-400 ml-1.5">Optional</span>
                  </label>
                </div>
                <div className={`form-input-container ${contactEmailError ? 'has-error' : ''}`}>
                  <Mail
                    size={15}
                    className={contactEmailError ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'}
                  />
                  <input
                    id="receiver-contact-email-input"
                    type="email"
                    maxLength={255}
                    value={contactEmail}
                    onChange={(e) => onContactEmailChange(e.target.value)}
                    placeholder="e.g., receiver@company.com"
                    className="font-medium"
                  />
                </div>
                {contactEmailError && (
                  <p className="field-error-message">
                    <AlertCircle size={12} /> {contactEmailError}
                  </p>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
