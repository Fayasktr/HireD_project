import React from 'react';
import { HeroFeatures } from '../components/HeroFeatures';
import { ForgotPasswordForm } from '../components/ForgotPasswordForm';

const CURRENT_YEAR = new Date().getFullYear();

export const CompanyForgotPasswordPage: React.FC = () => {
  return (
    <main className="portal-app-wrapper">
      <div className="portal-grid-container">
        {/* Left Hero Column: Brand, Heading, Highlights */}
        <HeroFeatures />

        {/* Right Column: Forgot Password Card */}
        <ForgotPasswordForm />
      </div>

      {/* Mobile Bottom Footer */}
      <footer className="portal-mobile-footer" aria-label="Copyright">
        Hire-D &copy; {CURRENT_YEAR}
      </footer>
    </main>
  );
};

export default CompanyForgotPasswordPage;
