import React from 'react';
import { User, Phone } from 'lucide-react';

export interface PassengerCoordinationSectionProps {
  passengerName: string;
  onPassengerNameChange: (val: string) => void;
  passengerPhone: string;
  onPassengerPhoneChange: (val: string) => void;
  passengerCount: string;
  onPassengerCountChange: (val: string) => void;
  luggageCount: string;
  onLuggageCountChange: (val: string) => void;
}

export const PassengerCoordinationSection: React.FC<PassengerCoordinationSectionProps> = ({
  passengerName,
  onPassengerNameChange,
  passengerPhone,
  onPassengerPhoneChange,
  passengerCount,
  onPassengerCountChange,
  luggageCount,
  onLuggageCountChange,
}) => {
  return (
    <section className="booking-section-card" aria-labelledby="section-passenger-coord-title">
      <div className="booking-section-header">
        <div>
          <h2 id="section-passenger-coord-title" className="booking-section-title">
            2. Passenger &amp; On-Site Coordination
          </h2>
        </div>
      </div>

      {/* Unified 2x2 Grid for Perfect Horizontal & Vertical Alignment */}
      <div className="passenger-grid">
        <div className="form-field-group">
          <label htmlFor="passenger-name-input" className="form-field-label" title="Passenger Full Name">
            Passenger Full Name
          </label>
          <div className="form-input-container">
            <User size={15} className="text-slate-400 shrink-0" />
            <input
              id="passenger-name-input"
              type="text"
              value={passengerName}
              onChange={(e) => onPassengerNameChange(e.target.value)}
              placeholder="Sarah Jenkins"
            />
          </div>
        </div>

        <div className="form-field-group">
          <label htmlFor="passenger-phone-input" className="form-field-label" title="Passenger Phone (Coordination Number)">
            Passenger Phone (Coordination Number)
          </label>
          <div className="form-input-container">
            <Phone size={15} className="text-slate-400 shrink-0" />
            <input
              id="passenger-phone-input"
              type="tel"
              value={passengerPhone}
              onChange={(e) => onPassengerPhoneChange(e.target.value)}
              placeholder="+91 98450 11223"
            />
          </div>
        </div>

        <div className="form-field-group">
          <label htmlFor="passenger-count-select" className="form-field-label" title="Passengers">
            Passengers
          </label>
          <div className="form-input-container">
            <select
              id="passenger-count-select"
              value={passengerCount}
              onChange={(e) => onPassengerCountChange(e.target.value)}
              className="cursor-pointer"
            >
              <option value="1 Passenger">1 Passenger</option>
              <option value="2 Passengers">2 Passengers</option>
              <option value="3 Passengers">3 Passengers</option>
              <option value="4+ Passengers">4+ Passengers</option>
            </select>
          </div>
        </div>

        <div className="form-field-group">
          <label htmlFor="luggage-count-select" className="form-field-label" title="Luggage Count">
            Luggage Count
          </label>
          <div className="form-input-container">
            <select
              id="luggage-count-select"
              value={luggageCount}
              onChange={(e) => onLuggageCountChange(e.target.value)}
              className="cursor-pointer"
            >
              <option value="1 Bag">1 Bag</option>
              <option value="2 Bags">2 Bags</option>
              <option value="3 Bags">3 Bags</option>
              <option value="4+ Bags">4+ Bags</option>
            </select>
          </div>
        </div>
      </div>
    </section>
  );
};
