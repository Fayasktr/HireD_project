import React from 'react';

export interface InfoNoticeProps {
  icon?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export const InfoNotice: React.FC<InfoNoticeProps> = ({
  icon,
  children,
  className = '',
}) => {
  return (
    <div className={`ui-info-notice ${className}`} role="note">
      {icon && <div className="ui-info-notice-icon">{icon}</div>}
      <div className="ui-info-notice-content">{children}</div>
    </div>
  );
};
