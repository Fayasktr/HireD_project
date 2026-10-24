import React from 'react';
import { HeaderLogo } from './HeaderLogo';
import { DriverDropoffIllustration } from './DriverDropoffIllustration';
import { SnakeRoadmap } from './SnakeRoadmap';

export const HeroHeader: React.FC = () => {
  return (
    <div className="hero-header">
      <div className="hero-header-text">
        <HeaderLogo />

        <h1 className="hero-heading">
          Powering <br className="hero-br-desktop" />
          smarter <br className="hero-br-desktop" />
          <span className="hero-heading-highlight">operations</span>{' '}
          <br className="hero-br-desktop" />
          together.
        </h1>

        <p className="hero-subheading">
          Access real-time trips, manage your operations, and grow with HireD.
        </p>
      </div>

      {/* Vehicle Fleet Transport Illustration in normal document flow below text */}
      <div className="mobile-hero-illustration" aria-hidden="true">
        <img
          src="/mobile-hero-fleet.webp"
          alt="HireD smart transport fleet operations"
          className="mobile-hero-fleet-img"
          loading="eager"
        />
      </div>
    </div>
  );
};

export const HeroFeatures: React.FC = () => {
  return (
    <section className="hero-section" aria-label="HireD B2B Portal Overview">
      <div className="hero-content">
        <HeroHeader />

        {/* Curvy Snake Driver Route Roadmap */}
        <SnakeRoadmap />
      </div>

      <div className="hero-illustration-container">
        <DriverDropoffIllustration idPrefix="desktop" />
      </div>
    </section>
  );
};
