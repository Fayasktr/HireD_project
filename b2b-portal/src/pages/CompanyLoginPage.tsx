import React from 'react';
import { HeroFeatures, HeroHeader } from '../components/HeroFeatures';
import { PartnerLoginForm } from '../components/PartnerLoginForm';
import { FlowDivider } from '../components/FlowDivider';

const CURRENT_YEAR = new Date().getFullYear();

export const CompanyLoginPage: React.FC = () => {
  return (
    <main className="portal-app-wrapper">
      <FlowDivider />

      {/* Desktop / Tablet Grid (>= 768px) */}
      <div className="portal-grid-container desktop-layout">
        <HeroFeatures />
        <PartnerLoginForm />
      </div>

      {/* Mobile Flow (< 768px) - Single-column responsive flow */}
      <div className="mobile-layout">
        {/* 1. Brand Logo + Hero Heading + Subheading + Illustration */}
        <HeroHeader />

        {/* 2. Login Form Card */}
        <div className="mobile-form-container">
          <PartnerLoginForm />
        </div>

        {/* 3. Bottom Brand Tag */}
        <footer className="mobile-bottom-tag" aria-label="Copyright">
          Hire-D @ {CURRENT_YEAR}
        </footer>
      </div>
    </main>
  );
};

export default CompanyLoginPage;
