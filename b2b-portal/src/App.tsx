import React from 'react';
import { HeroFeatures, HeroHeader } from './components/HeroFeatures';
import { PartnerLoginForm } from './components/PartnerLoginForm';
import { DriverDropoffIllustration } from './components/DriverDropoffIllustration';
import { SnakeRoadmap } from './components/SnakeRoadmap';
import { FlowDivider } from './components/FlowDivider';
import './App.css';

export const App: React.FC = () => {
  return (
    <main className="portal-app-wrapper">
      <FlowDivider />

      {/* Desktop / Tablet Grid (>= 769px) - Preserved exactly as before */}
      <div className="portal-grid-container desktop-layout">
        <HeroFeatures />
        <PartnerLoginForm />
      </div>

      {/* Mobile Flow (< 769px) */}
      <div className="mobile-layout">
        {/* 1. Brand Logo + Hero Heading + Subheading on top (HeroFeatures.tsx:L10-L21) */}
        <HeroHeader />

        {/* 2. Login Form with Road Snake starting at top-left and ending at bottom-right */}
        <div className="mobile-form-snake-wrap">
          <SnakeRoadmap variant="mobile-wrap" />
          <PartnerLoginForm />
        </div>

        {/* 3. Luxury Car Drop-off Illustration below the form */}
        <div className="mobile-illustration-wrap">
          <DriverDropoffIllustration />
        </div>
      </div>
    </main>
  );
};

export default App;
