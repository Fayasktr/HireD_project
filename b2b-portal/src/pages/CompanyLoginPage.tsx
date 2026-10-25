import React from 'react';
import { HeroFeatures } from '../components/HeroFeatures';
import { PartnerLoginForm } from '../components/PartnerLoginForm';

const CURRENT_YEAR = new Date().getFullYear();

export const CompanyLoginPage: React.FC = () => {
  return (
    <main className="portal-app-wrapper">
      <div className="portal-grid-container">
        {/* Left Hero Column: Brand, Heading, Highlights */}
        <HeroFeatures />

        {/* Right Column: Unified Login Card */}
        <PartnerLoginForm />
      </div>

      {/* Mobile Bottom Footer */}
      <footer className="portal-mobile-footer" aria-label="Copyright">
        Hire-D &copy; {CURRENT_YEAR}
      </footer>
    </main>
  );
};

export default CompanyLoginPage;
