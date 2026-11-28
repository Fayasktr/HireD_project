import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  Building2,
  MapPin,
  User,
  Phone,
  Mail,
  Lock,
  CheckCircle2,
  Save,
  Loader2,
  ShieldCheck,
  Pencil,
  X,
} from 'lucide-react';
import { useQueryClient } from '@tanstack/react-query';
import { DashboardSidebar } from '../components/dashboard/DashboardSidebar';
import { DashboardTopbar } from '../components/dashboard/DashboardTopbar';
import { CreditLimitCard } from '../components/dashboard/CreditLimitCard';
import { PasswordResetModal } from '../components/dashboard/PasswordResetModal';
import { useCompanyProfile } from '../hooks/useCompanyProfile';
import { useLogout } from '../hooks/useLogout';
import { useAuthStore } from '../store/useAuthStore';
import { updateCompanyProfileApi } from '../services/authService';
import { QUERY_KEYS } from '../config/queryKeys';
import { ROUTES } from '../routes/paths';
import { toast } from '../store/useToastStore';
import '../components/dashboard/dashboard.css';

const contactSchema = z.object({
  contactPerson: z.string().trim().min(2, 'Primary contact name is required'),
  contactPhone: z
    .string()
    .trim()
    .min(8, 'Enter a valid phone number')
    .max(20, 'Phone number is too long'),
  contactEmail: z.string().trim().email('Enter a valid email address'),
});

type ContactFormValues = z.infer<typeof contactSchema>;

export const CompanyProfilePage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { logout: handleSignOut, isLoggingOut } = useLogout();
  const { companyName, userRole, regions, rawProfile, profileQuery } = useCompanyProfile();
  const authCompany = useAuthStore((state) => state.company);
  const authUser = useAuthStore((state) => state.user);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [helpNoticeModal, setHelpNoticeModal] = useState(false);
  const [isEditingContact, setIsEditingContact] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const companyRecord = rawProfile?.company || authCompany;
  const companyAddress = companyRecord?.address || 'Not configured';
  const isActive = companyRecord?.isActive !== false;

  const currentContactPerson = companyRecord?.contactPerson || 'Not provided';
  const currentContactPhone = companyRecord?.contactPhone || 'Not provided';
  const currentContactEmail = companyRecord?.contactEmail || authUser?.email || 'Not provided';

  const {
    register: registerContact,
    handleSubmit: handleContactSubmit,
    reset: resetContactForm,
    formState: { errors: contactErrors, isSubmitting: isSavingContact },
  } = useForm<ContactFormValues>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      contactPerson: '',
      contactPhone: '',
      contactEmail: '',
    },
  });

  useEffect(() => {
    resetContactForm({
      contactPerson: companyRecord?.contactPerson || '',
      contactPhone: companyRecord?.contactPhone || '',
      contactEmail: companyRecord?.contactEmail || authUser?.email || '',
    });
  }, [
    companyRecord?.contactPerson,
    companyRecord?.contactPhone,
    companyRecord?.contactEmail,
    authUser?.email,
    resetContactForm,
  ]);

  const onSaveContact = async (values: ContactFormValues) => {
    try {
      await updateCompanyProfileApi(values);
      await queryClient.invalidateQueries({ queryKey: QUERY_KEYS.profile.all });
      toast.success('Primary contact details updated.', 'Profile Saved');
      setIsEditingContact(false);
    } catch (err) {
      toast.error(
        (err as Error)?.message || 'Unable to update primary contact details.',
        'Update Failed'
      );
    }
  };

  const handleCancelContactEdit = () => {
    resetContactForm({
      contactPerson: companyRecord?.contactPerson || '',
      contactPhone: companyRecord?.contactPhone || '',
      contactEmail: companyRecord?.contactEmail || authUser?.email || '',
    });
    setIsEditingContact(false);
  };

  const handleSelectTab = (tabId: string) => {
    if (tabId === 'dashboard') navigate(ROUTES.DASHBOARD);
    else if (tabId === 'book-driver') navigate(ROUTES.BOOK_DRIVER);
    else if (tabId === 'fleet' || tabId === 'vehicles') navigate(ROUTES.VEHICLES);
    else if (tabId === 'requests') navigate(ROUTES.MY_REQUESTS);
    else if (tabId === 'active-trips') navigate(ROUTES.ACTIVE_TRIPS);
    else if (tabId === 'history' || tabId === 'trip-history') navigate(ROUTES.TRIP_HISTORY);
    else if (tabId === 'invoices') navigate(ROUTES.INVOICES);
    else if (tabId === 'rate-card') navigate(ROUTES.RATE_CARD);
    else if (tabId === 'profile') {
      // already here
    } else navigate(ROUTES.DASHBOARD);
  };

  return (
    <div className="dashboard-shell">
      <DashboardSidebar
        activeTab="profile"
        onSelectTab={handleSelectTab}
        onOpenBooking={() => navigate(ROUTES.BOOK_DRIVER)}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="dashboard-main-area">
        <DashboardTopbar
          companyName={companyName}
          userRole={userRole}
          title="Company Profile"
          onSignOut={handleSignOut}
          isSigningOut={isLoggingOut}
          onToggleMobileMenu={() => setMobileMenuOpen(!mobileMenuOpen)}
          onOpenHelp={() => setHelpNoticeModal(true)}
        />

        <main className="dashboard-content-container">
          <div className="w-full flex flex-col gap-6">
            {/* 1. Company Details & Operating Regions */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-5 border-b border-slate-100">
                <div className="flex items-center gap-3.5">
                  <div className="w-12 h-12 rounded-2xl bg-[#F3E8FA] border border-[#E9D5F5] text-[#6F2794] flex items-center justify-center font-bold text-lg shrink-0">
                    {companyName.charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 leading-tight">
                      {companyName}
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Corporate Partner
                    </p>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${
                    isActive
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : 'bg-rose-50 text-rose-700 border-rose-200'
                  }`}
                >
                  <CheckCircle2 size={13} />
                  {isActive ? 'Active Account' : 'Inactive'}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-5">
                <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1.5">
                    <Building2 size={13} className="text-[#6F2794]" />
                    <span>Registered Address</span>
                  </div>
                  <p className="text-sm font-medium text-slate-800 leading-relaxed">
                    {profileQuery.isLoading ? 'Loading company address...' : companyAddress}
                  </p>
                </div>

                <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80">
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-2">
                    <MapPin size={13} className="text-[#6F2794]" />
                    <span>Operating Regions</span>
                  </div>
                  {regions.length > 0 ? (
                    <div className="flex flex-wrap gap-2">
                      {regions.map((region) => (
                        <span
                          key={region.id}
                          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white border border-[#E9D5F5] text-xs font-semibold text-[#6F2794] shadow-2xs"
                        >
                          <MapPin size={11} />
                          <span>{region.name}</span>
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500 italic">
                      No operating regions assigned yet.
                    </p>
                  )}
                </div>
              </div>
            </section>

            {/* 2. Credit Summary */}
            <CreditLimitCard />

            {/* 3. Primary Contact Details (Read-Only by default, Edit on click) */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-100">
                <div>
                  <div className="flex items-center gap-2">
                    <User size={16} className="text-[#6F2794]" />
                    <h3 className="text-sm font-bold text-slate-900">
                      Primary Contact Details
                    </h3>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Point of contact for dispatch updates, invoices, and operations.
                  </p>
                </div>

                {!isEditingContact && (
                  <button
                    type="button"
                    onClick={() => setIsEditingContact(true)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-[#E9D5F5] bg-[#FBF8FD] hover:bg-[#F3E8FA] text-xs font-semibold text-[#6F2794] transition cursor-pointer"
                  >
                    <Pencil size={13} />
                    <span>Edit</span>
                  </button>
                )}
              </div>

              {!isEditingContact ? (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
                  <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-1">
                      <User size={12} className="text-[#6F2794]" />
                      <span>Primary Contact Name</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {currentContactPerson}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-1">
                      <Phone size={12} className="text-[#6F2794]" />
                      <span>Phone Number</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 font-mono truncate">
                      {currentContactPhone}
                    </p>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50/80 border border-slate-200/80">
                    <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-400 mb-1">
                      <Mail size={12} className="text-[#6F2794]" />
                      <span>Email Address</span>
                    </div>
                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {currentContactEmail}
                    </p>
                  </div>
                </div>
              ) : (
                <form
                  onSubmit={handleContactSubmit(onSaveContact)}
                  className="pt-4 space-y-4"
                  noValidate
                >
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div>
                      <label
                        htmlFor="contactPerson"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Primary Contact Name
                      </label>
                      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-[#6F2794] focus-within:ring-2 focus-within:ring-[#6F2794]/15 transition">
                        <User size={15} className="text-slate-400 shrink-0" />
                        <input
                          id="contactPerson"
                          type="text"
                          {...registerContact('contactPerson')}
                          placeholder="e.g., Venkidesh"
                          className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 outline-none border-0 p-0"
                        />
                      </div>
                      {contactErrors.contactPerson && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          {contactErrors.contactPerson.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contactPhone"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Phone Number
                      </label>
                      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-[#6F2794] focus-within:ring-2 focus-within:ring-[#6F2794]/15 transition">
                        <Phone size={15} className="text-slate-400 shrink-0" />
                        <input
                          id="contactPhone"
                          type="tel"
                          {...registerContact('contactPhone')}
                          placeholder="+91 98765 43210"
                          className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 outline-none border-0 p-0 font-mono"
                        />
                      </div>
                      {contactErrors.contactPhone && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          {contactErrors.contactPhone.message}
                        </p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="contactEmail"
                        className="block text-xs font-semibold text-slate-700 mb-1.5"
                      >
                        Email Address
                      </label>
                      <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus-within:bg-white focus-within:border-[#6F2794] focus-within:ring-2 focus-within:ring-[#6F2794]/15 transition">
                        <Mail size={15} className="text-slate-400 shrink-0" />
                        <input
                          id="contactEmail"
                          type="email"
                          {...registerContact('contactEmail')}
                          placeholder="ops@company.com"
                          className="w-full bg-transparent text-sm text-slate-800 placeholder:text-slate-400 outline-none border-0 p-0"
                        />
                      </div>
                      {contactErrors.contactEmail && (
                        <p className="text-[11px] text-rose-600 mt-1">
                          {contactErrors.contactEmail.message}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="pt-2 flex items-center justify-end gap-2.5">
                    <button
                      type="button"
                      onClick={handleCancelContactEdit}
                      disabled={isSavingContact}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-semibold text-slate-700 transition cursor-pointer"
                    >
                      <X size={14} />
                      <span>Cancel</span>
                    </button>
                    <button
                      type="submit"
                      disabled={isSavingContact}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#6F2794] hover:bg-[#5B1F7A] disabled:opacity-50 text-white text-xs font-semibold transition cursor-pointer shadow-xs"
                    >
                      {isSavingContact ? (
                        <Loader2 size={14} className="animate-spin" />
                      ) : (
                        <Save size={14} />
                      )}
                      <span>{isSavingContact ? 'Saving...' : 'Save Contact Details'}</span>
                    </button>
                  </div>
                </form>
              )}
            </section>

            {/* 4. Account Security / Update Password */}
            <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-[#F3E8FA] border border-[#E9D5F5] text-[#6F2794] flex items-center justify-center shrink-0">
                  <ShieldCheck size={18} />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-slate-900">Account Security</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Update your corporate portal password regularly to keep your account secure.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setShowPasswordModal(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#6F2794] hover:bg-[#5B1F7A] text-white text-xs font-semibold transition cursor-pointer shadow-xs shrink-0"
              >
                <Lock size={14} />
                <span>Update Password</span>
              </button>
            </section>
          </div>
        </main>
      </div>

      <PasswordResetModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        companyName={companyName}
      />

      {helpNoticeModal && (
        <div
          className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center p-4 z-50"
          role="dialog"
          aria-modal="true"
          onClick={() => setHelpNoticeModal(false)}
        >
          <div
            className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full p-5 text-left"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-bold text-slate-900 mb-1">
              HireD B2B Operations Support
            </h3>
            <p className="text-xs text-slate-600 mb-4 leading-relaxed">
              Contact our 24/7 Operations Desk for company account updates or credit limit changes.
            </p>
            <button
              type="button"
              onClick={() => setHelpNoticeModal(false)}
              className="w-full py-2 bg-[#6F2794] hover:bg-[#5B1F7A] text-white font-semibold text-xs rounded-xl transition cursor-pointer"
            >
              Understood
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CompanyProfilePage;
