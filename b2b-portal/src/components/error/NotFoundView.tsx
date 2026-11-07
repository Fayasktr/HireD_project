import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Route, ArrowLeft, LayoutDashboard, LogIn } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { useAuthStore } from '../../store/useAuthStore';
import { tokenStorage } from '../../services/tokenStorage';

export const NotFoundView: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const hasStoredToken = tokenStorage.hasValidActiveToken();

  const isUserLoggedIn = isAuthenticated || hasStoredToken;

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 bg-slate-50 font-sans">
      <div className="max-w-[420px] w-full bg-white rounded-2xl shadow-xl border border-slate-200/90 p-6 sm:p-7 text-center">
        {/* Navigation / Route Icon */}
        <div className="mx-auto w-12 h-12 rounded-xl bg-[#F3E8FA] border border-[#6F2794]/20 text-[#6F2794] flex items-center justify-center mb-4 shadow-sm">
          <Route className="w-6 h-6" />
        </div>

        {/* Status Code & Headings */}
        <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#6F2794] bg-[#F3E8FA] border border-[#6F2794]/25 px-2.5 py-1 rounded-full mb-2.5">
          <span className="w-1.5 h-1.5 rounded-full bg-[#6F2794] animate-pulse" />
          404 &bull; Page Not Found
        </span>
        <h1 className="text-xl sm:text-[22px] font-bold text-slate-900 tracking-tight mb-2">
          Page Not Found
        </h1>
        <p className="text-[13px] text-slate-600 leading-relaxed max-w-xs mx-auto mb-6">
          The operations page or destination you are navigating to does not exist, was moved, or you may have entered an outdated URL.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs sm:text-[13px] font-semibold transition cursor-pointer"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Turn Back</span>
          </button>

          {isUserLoggedIn ? (
            <button
              type="button"
              onClick={() => navigate(ROUTES.DASHBOARD)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs sm:text-[13px] font-bold bg-[#6F2794] hover:bg-[#5B1F7A] shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Operations Dashboard</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate(ROUTES.LOGIN)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl text-white text-xs sm:text-[13px] font-bold bg-[#6F2794] hover:bg-[#5B1F7A] shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" />
              <span>Partner Login</span>
            </button>
          )}
        </div>

        {/* Footer Support Tagline */}
        <p className="text-[11.5px] text-slate-400 mt-6 border-t border-slate-100 pt-3.5">
          HireD Fleet Platform &bull; Need dispatch assistance? Contact ops desk.
        </p>
      </div>
    </div>
  );
};

export default NotFoundView;
