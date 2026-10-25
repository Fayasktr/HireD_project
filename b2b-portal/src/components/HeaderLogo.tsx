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
      <span className={`brand-logo-text ${imgClassName}`.trim()}>
        <span className="logo-text-hire">Hire</span>
        <span className="logo-text-d">D</span>
      </span>
    </div>
  );
};
