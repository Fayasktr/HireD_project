import React from 'react';

export const HeaderLogo: React.FC = () => {
  return (
    <div className="brand-logo-card" aria-label="HireD Logo">
      <img
        src="/logo.svg"
        alt="HireD"
        className="brand-logo-img"
        height={32}
      />
    </div>
  );
};
