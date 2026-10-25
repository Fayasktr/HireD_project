import React from 'react';
import { BarChart3, Users, ShieldCheck } from 'lucide-react';
import { HeaderLogo } from './HeaderLogo';

export interface FeatureHighlightItem {
  icon: React.ReactNode;
  title: string;
  description: string;
}

export const FEATURE_HIGHLIGHTS: FeatureHighlightItem[] = [
  {
    icon: <BarChart3 size={17} />,
    title: 'Real-time visibility',
    description: 'Track trips & operations',
  },
  {
    icon: <Users size={17} />,
    title: 'Faster coordination',
    description: 'Work seamlessly with HireD',
  },
  {
    icon: <ShieldCheck size={17} />,
    title: 'Secure & reliable',
    description: 'Always protected',
  },
];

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

      {/* Mobile Illustration Banner (displayed on mobile viewport in natural document flow) */}
      <div className="mobile-hero-illustration" aria-hidden="true">
        <img
          src="/mobile-chauffeur-pickup.webp"
          alt="HireD executive chauffeur transport operations"
          className="mobile-hero-fleet-img"
          loading="eager"
          width={720}
          height={420}
        />
      </div>
    </div>
  );
};

export const HeroFeaturesList: React.FC = () => {
  return (
    <div className="hero-feature-badges" aria-label="Key operational capabilities">
      {FEATURE_HIGHLIGHTS.map((feature, idx) => (
        <div key={idx} className="feature-badge-row">
          <div className="badge-icon-circle" aria-hidden="true">
            {feature.icon}
          </div>
          <div className="badge-text-box">
            <h2 className="badge-title">{feature.title}</h2>
            <p className="badge-subtitle">{feature.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export const HeroFeatures: React.FC = () => {
  return (
    <section className="hero-section" aria-label="HireD B2B Portal Overview">
      <div className="hero-content">
        <HeroHeader />
        <HeroFeaturesList />
      </div>
    </section>
  );
};
