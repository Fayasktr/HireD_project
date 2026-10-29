import React from 'react';

export interface HeaderLogoProps {
  className?: string;
  imgClassName?: string;
}

export const HeaderLogo: React.FC<HeaderLogoProps> = ({
  className = '',
  imgClassName = '',
}) => {
  return (
    <div className={`brand-logo-card ${className}`.trim()} aria-label="HireD Logo">
      <img
        src="/logo.svg"
        alt="HireD Logo"
        className={`brand-logo-img ${imgClassName}`.trim()}
      />
    </div>
  );
};
