import React from 'react';
import { HeroFeatures } from '../components/HeroFeatures';
import { SetupPasswordForm } from '../components/SetupPasswordForm';

const CURRENT_YEAR = new Date().getFullYear();

export const CompanySetupPasswordPage: React.FC = () => {
  return (
    <main className="portal-app-wrapper">
      <div className="portal-grid-container">
        {/* Left Hero Column: Brand, Heading, Highlights */}
        <HeroFeatures />

        {/* Right Column: Setup Password Card */}
        <SetupPasswordForm />
      </div>

      {/* Mobile Bottom Footer */}
      <footer className="portal-mobile-footer" aria-label="Copyright">
        Hire-D &copy; {CURRENT_YEAR}
      </footer>
    </main>
  );
};

export default CompanySetupPasswordPage;
