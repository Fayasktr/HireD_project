import React from 'react';
import { ChartNoAxesColumnIncreasing, Users, ShieldCheck } from 'lucide-react';
import { HeaderLogo } from './HeaderLogo';

export interface FeatureHighlightItem {
  icon: React.ReactNode;
  title: string;
  description: string;
}

const FEATURE_HIGHLIGHTS: FeatureHighlightItem[] = [
  {
    icon: <ChartNoAxesColumnIncreasing size={20} className="feature-icon" />,
    title: 'Real-time visibility',
    description: 'Track trips & operations',
  },
  {
    icon: <Users size={20} className="feature-icon" />,
    title: 'Faster coordination',
    description: 'Work seamlessly with HireD',
  },
  {
    icon: <ShieldCheck size={20} className="feature-icon" />,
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
          <span className="hero-heading-line">Powering smarter</span>{' '}
          <span className="hero-heading-line">
            <span className="hero-heading-highlight">operations</span> together.
          </span>
        </h1>

        <p className="hero-subheading">
          Access real-time trips, manage your operations, and grow with HireD.
        </p>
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
            <h2 className="badge-title" title={feature.title}>{feature.title}</h2>
            <p className="badge-subtitle">{feature.description}</p>
          </div>
        </div>
      ))}
    </div>
  );
};

export const HeroFeatures: React.FC = () => {
  return (
    <section className="hero-section" aria-label="HireD Features">
      <div className="hero-content">
        <HeroHeader />
        <HeroFeaturesList />
      </div>
    </section>
  );
};
