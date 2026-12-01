import React, { useState, useRef, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Building2, ChevronDown, KeyRound, LogOut } from 'lucide-react';
import { SignOutConfirmationModal } from './SignOutConfirmationModal';
import { PasswordResetModal } from './PasswordResetModal';
import { resolveCompanyName } from '../../utils/companyName';
import { ROUTES } from '../../routes/paths';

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
  const navigate = useNavigate();
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showSignOutModal, setShowSignOutModal] = useState(false);
  const [showPasswordResetModal, setShowPasswordResetModal] = useState(false);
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
            </div>

            <div className="profile-dropdown-items">
              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  navigate(ROUTES.PROFILE);
                }}
                className="profile-dropdown-item"
                role="menuitem"
              >
                <Building2 size={15} className="profile-dropdown-item-icon text-[#6F2794]" />
                <span>Company Profile</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setShowProfileMenu(false);
                  setShowPasswordResetModal(true);
                }}
                className="profile-dropdown-item"
                role="menuitem"
              >
                <KeyRound size={15} className="profile-dropdown-item-icon text-[#6F2794]" />
                <span>Password Reset</span>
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

      {/* Password Reset Modal */}
      <PasswordResetModal
        isOpen={showPasswordResetModal}
        onClose={() => setShowPasswordResetModal(false)}
        companyName={displayCompanyName}
      />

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
