import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, CheckCircle2, Building2, LogOut } from 'lucide-react';
import { SignOutConfirmationModal } from './SignOutConfirmationModal';
import { resolveCompanyName } from '../../utils/companyName';

export interface TopbarUserMenuProps {
  companyName: string;
  userRole: string;
  userEmail?: string;
  onSignOut: () => void;
  isSigningOut?: boolean;
}

/**
 * Encapsulated Topbar User Profile & Session Menu Component.
 * Follows Single Responsibility Principle (SRP).
 */
export const TopbarUserMenu: React.FC<TopbarUserMenuProps> = ({
  companyName,
  userRole,
  userEmail,
  onSignOut,
  isSigningOut = false,
}) => {
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideInteraction = (e: MouseEvent | TouchEvent) => {
      if (profileMenuRef.current && !profileMenuRef.current.contains(e.target as Node)) {
        setShowProfileMenu(false);
      }
    };
    if (showProfileMenu) {
      document.addEventListener('mousedown', handleOutsideInteraction);
      document.addEventListener('touchstart', handleOutsideInteraction, { passive: true });
    }
    return () => {
      document.removeEventListener('mousedown', handleOutsideInteraction);
      document.removeEventListener('touchstart', handleOutsideInteraction);
    };
  }, [showProfileMenu]);

  const displayCompanyName = resolveCompanyName(companyName);
  const avatarInitial = displayCompanyName.charAt(0).toUpperCase();

  return (
    <>
      <div className={`relative ${showProfileMenu ? 'z-30' : ''}`} ref={profileMenuRef}>
        <button
          type="button"
          onClick={() => setShowProfileMenu((prev) => !prev)}
          className={`profile-pill-trigger ${showProfileMenu ? 'active' : ''}`}
          aria-expanded={showProfileMenu}
          aria-label={`${displayCompanyName} account menu`}
          title={displayCompanyName}
        >
          <div className="profile-avatar-circle">{avatarInitial}</div>
          <div className="text-left hidden sm:block">
            <p className="text-xs font-bold text-slate-900 leading-tight">
              {displayCompanyName}
            </p>
            <p className="text-[10.5px] text-slate-500 leading-tight">{userRole}</p>
          </div>
          <ChevronDown
            size={14}
            className={`text-slate-400 ml-0.5 transition-transform duration-200 ${
              showProfileMenu ? 'rotate-180 text-slate-600' : ''
            }`}
          />
        </button>

        {showProfileMenu && (
          <div className="profile-dropdown-menu" role="menu">
            <div className="profile-dropdown-header">
              <p className="profile-dropdown-company-name">{displayCompanyName}</p>
              <p className="profile-dropdown-user-role">{userRole}</p>
              <div className="profile-dropdown-badge">
                <CheckCircle2 size={12} className="text-emerald-600 shrink-0" />
                <span>Enterprise SLA Active</span>
              </div>
            </div>

            <div className="profile-dropdown-items">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  const el = document.getElementById('support-section');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className="profile-dropdown-item"
                role="menuitem"
              >
                <Building2 size={15} className="profile-dropdown-item-icon" />
                <span>Company Operations</span>
              </button>
            </div>

            <div className="profile-dropdown-divider" />

            <button
              type="button"
              onClick={() => {
                setShowProfileMenu(false);
                setShowSignOutModal(true);
              }}
              className="profile-dropdown-item-danger"
              role="menuitem"
            >
              <LogOut size={15} className="profile-dropdown-item-danger-icon" />
              <span>Sign Out</span>
            </button>
          </div>
        )}
      </div>

      {/* Sign Out Confirmation Modal */}
      <SignOutConfirmationModal
        isOpen={showSignOutModal}
        isLoading={isSigningOut}
        onClose={() => {
          if (!isSigningOut) {
            setShowSignOutModal(false);
          }
        }}
        onConfirm={() => {
          onSignOut();
        }}
        companyName={displayCompanyName}
        userRole={userRole}
        userEmail={userEmail}
      />
    </>
  );
};
