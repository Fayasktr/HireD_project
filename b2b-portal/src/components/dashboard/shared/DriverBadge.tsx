import React from 'react';
import { User } from 'lucide-react';


export interface DriverAvatarProps {
  avatarUrl?: string | null;
  name?: string | null;
  size?: 'sm' | 'md';
}

export const DriverAvatar: React.FC<DriverAvatarProps> = ({ avatarUrl, name, size = 'md' }) => {
  const [imageError, setImageError] = React.useState(false);

  if (avatarUrl && !imageError) {
    return (
      <div
        className={`departure-card__driver-icon departure-card__driver-icon--avatar ${
          size === 'sm' ? 'w-7 h-7' : ''
        }`}
      >
        <img
          src={avatarUrl}
          alt={name || 'Driver'}
          className="departure-card__driver-img"
          onError={() => setImageError(true)}
          loading="lazy"
        />
      </div>
    );
  }

  if (name && name.trim()) {
    const initials = name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0]?.toUpperCase())
      .join('');
    return (
      <div
        className={`departure-card__driver-icon departure-card__driver-icon--initials ${
          size === 'sm' ? 'w-7 h-7 text-[10px]' : ''
        }`}
      >
        <span>{initials || <User size={size === 'sm' ? 12 : 14} />}</span>
      </div>
    );
  }

  return (
    <div
      className={`departure-card__driver-icon departure-card__driver-icon--empty ${
        size === 'sm' ? 'w-7 h-7' : ''
      }`}
    >
      <User size={size === 'sm' ? 12 : 14} />
    </div>
  );
};
