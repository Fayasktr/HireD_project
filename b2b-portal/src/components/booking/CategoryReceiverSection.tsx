import React from 'react';
import { User, Phone } from 'lucide-react';
import { TRIP_CATEGORY_META, type B2BTripCategory } from '@/constants/tripCategories';

export interface CategoryReceiverSectionProps {
  category: B2BTripCategory;
  contactName: string;
  onContactNameChange: (val: string) => void;
  contactPhone: string;
  onContactPhoneChange: (val: string) => void;
  contactPhoneError?: string;
}

/**
 * Receiver / Yard Receiver Contact card (FR-802, FR-832).
 * Binds cleanly to backend `contactName` and `contactPhone` fields.
 */
export const CategoryReceiverSection: React.FC<CategoryReceiverSectionProps> = ({
  category,
  contactName,
  onContactNameChange,
  contactPhone,
  onContactPhoneChange,
  contactPhoneError,
}) => {
  const meta = TRIP_CATEGORY_META[category];

  return (
    <section className="booking-section-card" aria-labelledby="section-receiver-contact-title">
      <div className="booking-section-header">
        <div>
          <h2 id="section-receiver-contact-title" className="booking-section-title">
            2. {meta.contactTitle}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">{meta.contactSubtitle}</p>
        </div>
        <span className="text-[11px] font-medium text-slate-400 px-2 py-0.5 rounded bg-slate-100">
          Optional
        </span>
      </div>

      <div className="booking-section-body">
        <div className="booking-fields-grid-2">
          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="receiver-contact-name-input" className="form-field-label">
                <span>CONTACT PERSON NAME</span>
              </label>
            </div>
            <div className="form-input-container">
              <User size={15} className="text-slate-400 shrink-0" />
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
          </div>

          <div className="form-field-group">
            <div className="form-field-header">
              <label htmlFor="receiver-contact-phone-input" className="form-field-label">
                <span>CONTACT PHONE NUMBER</span>
              </label>
            </div>
            <div className={`form-input-container ${contactPhoneError ? 'has-error' : ''}`}>
              <Phone size={15} className={contactPhoneError ? 'text-rose-500 shrink-0' : 'text-slate-400 shrink-0'} />
              <input
                id="receiver-contact-phone-input"
                type="tel"
                maxLength={30}
                value={contactPhone}
                onChange={(e) => onContactPhoneChange(e.target.value)}
                placeholder="+919845011223"
                className="font-medium"
              />
            </div>
            {contactPhoneError ? (
              <p className="field-error-message">
                <span>{contactPhoneError}</span>
              </p>
            ) : (
              <p className="text-[11px] text-slate-400 mt-1">{meta.contactPhoneHint}</p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
