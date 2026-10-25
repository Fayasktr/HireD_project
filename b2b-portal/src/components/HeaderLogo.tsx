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
        alt="HireD"
        className={`brand-logo-img ${imgClassName}`.trim()}
        height={32}
      />
    </div>
  );
};
