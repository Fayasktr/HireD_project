import React from 'react';
import { HeroFeatures, HeroHeader } from './components/HeroFeatures';
import { PartnerLoginForm } from './components/PartnerLoginForm';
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

      {/* Mobile Flow (< 769px) - Clean flow matching mobile mockup */}
      <div className="mobile-layout">
        {/* 1. Brand Logo + Hero Heading + Subheading + Top-Right Illustration */}
        <HeroHeader />

        {/* 2. Login Form Card */}
        <div className="mobile-form-container">
          <PartnerLoginForm />
        </div>

        {/* 3. Bottom Brand Tag */}
        <footer className="mobile-bottom-tag" aria-label="Copyright">
          Hire-D @ {new Date().getFullYear()}
        </footer>
      </div>
    </main>
  );
};

export default App;
