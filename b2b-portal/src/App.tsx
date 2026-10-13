import React from 'react';
import { HeroFeatures } from './components/HeroFeatures';
import { PartnerLoginForm } from './components/PartnerLoginForm';
import { FlowDivider } from './components/FlowDivider';
import './App.css';

export const App: React.FC = () => {
  return (
    <main className="portal-app-wrapper">
      <FlowDivider />
      <div className="portal-grid-container">
        <HeroFeatures />
        <PartnerLoginForm />
      </div>
    </main>
  );
};

export default App;
