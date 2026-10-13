import React from 'react';
import { HeroFeatures, HeroHeader } from './components/HeroFeatures';
import { PartnerLoginForm } from './components/PartnerLoginForm';
import { DriverDropoffIllustration } from './components/DriverDropoffIllustration';
import { FlowDivider } from './components/FlowDivider';
import './App.css';

export const App: React.FC = () => {
  return (
    <main className="portal-app-wrapper">
      <FlowDivider />

      {/* Desktop / Tablet Grid (>= 769px) - Preserved with road intact */}
      <div className="portal-grid-container desktop-layout">
        <HeroFeatures />
        <PartnerLoginForm />
      </div>

      {/* Mobile Flow (< 769px) - Clean flow without road */}
      <div className="mobile-layout">
        {/* 1. Brand Logo + Hero Heading + Subheading on top (HeroFeatures.tsx:L10-L21) */}
        <HeroHeader />

        {/* 2. Login Form (road hidden on screens < 769px) */}
        <div className="mobile-form-container">
          <PartnerLoginForm />
        </div>

        {/* 3. Luxury Car Drop-off Illustration below the form */}
        <div className="mobile-illustration-wrap">
          <DriverDropoffIllustration idPrefix="mobile" />
        </div>
      </div>
    </main>
  );
};

export default App;
