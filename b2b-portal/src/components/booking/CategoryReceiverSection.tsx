import React, { useState } from 'react';
import { User, AlertCircle, ChevronDown } from 'lucide-react';
import {
  getCountries,
  getCountryCallingCode,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js';
import { TRIP_CATEGORY_META, type B2BTripCategory } from '@/constants/tripCategories';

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

export interface CategoryReceiverSectionProps {
  category: B2BTripCategory;
  contactName: string;
  onContactNameChange: (val: string) => void;
  contactNameError?: string;
  contactPhone: string;
  onContactPhoneChange: (val: string) => void;
  contactPhoneError?: string;
}

/**
 * Mandatory Receiver / Yard Receiver Contact card (FR-802, FR-832).
 * Binds cleanly to backend `contactName` and `contactPhone` fields.
 */
export const CategoryReceiverSection: React.FC<CategoryReceiverSectionProps> = ({
  category,
  contactName,
  onContactNameChange,
  contactNameError,
  contactPhone,
  onContactPhoneChange,
  contactPhoneError,
}) => {
  const meta = TRIP_CATEGORY_META[category];
  const [selectedIso, setSelectedIso] = useState<CountryCode>('IN');
  const parsedPhone = splitPhoneValue(contactPhone, selectedIso);
  const selectedCountry = COUNTRY_BY_ISO.get(parsedPhone.iso) ?? COUNTRY_BY_ISO.get('IN')!;

  const handleCountryIsoChange = (nextIso: CountryCode) => {
    setSelectedIso(nextIso);
    const nextOpt = COUNTRY_BY_ISO.get(nextIso);
    if (nextOpt && parsedPhone.localNumber) {
      onContactPhoneChange(`${nextOpt.dialCode}${parsedPhone.localNumber}`);
    }
  };

  const handleLocalNumberChange = (rawDigits: string) => {
    const trimmed = rawDigits.trim();
    if (trimmed.startsWith('+')) {
      const parsed = splitPhoneValue(trimmed, parsedPhone.iso);
      setSelectedIso(parsed.iso);
      onContactPhoneChange(
        parsed.localNumber ? `${parsed.dialCode}${parsed.localNumber}` : ''
      );
      return;
    }
    const cleaned = rawDigits.replace(/[^\d]/g, '');
    onContactPhoneChange(cleaned ? `${parsedPhone.dialCode}${cleaned}` : '');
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
            <div className={`form-input-container phone-input-container ${contactPhoneError ? 'has-error' : ''}`}>
              <div className="country-code-picker">
                <span className="country-code-display" aria-hidden="true">
                  {selectedCountry.flag} {selectedCountry.dialCode}
                </span>
                <ChevronDown size={12} className="text-slate-400 shrink-0 pointer-events-none" aria-hidden="true" />
                <select
                  aria-label="Country code"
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
                id="receiver-contact-phone-input"
                type="tel"
                inputMode="numeric"
                maxLength={15}
                value={parsedPhone.localNumber}
                onChange={(e) => handleLocalNumberChange(e.target.value)}
                placeholder="9845011223"
                className="phone-local-input font-medium"
              />
            </div>
            {contactPhoneError && (
              <p className="field-error-message">
                <AlertCircle size={12} /> {contactPhoneError}
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
