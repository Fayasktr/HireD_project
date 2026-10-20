import React from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPinOff, ArrowLeft, LayoutDashboard, LogIn } from 'lucide-react';
import { ROUTES } from '../../routes/paths';
import { useAuthStore } from '../../store/useAuthStore';

export const NotFoundView: React.FC = () => {
  const navigate = useNavigate();
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  const hasStoredToken = Boolean(
    typeof window !== 'undefined' && localStorage.getItem('hired_auth_token')
  );

  const isUserLoggedIn = isAuthenticated || hasStoredToken;

  return (
    <div className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-slate-50 font-sans">
      <div className="max-w-lg w-full bg-white rounded-2xl shadow-xl border border-slate-200 p-8 text-center">
        {/* Animated Icon Container */}
        <div className="mx-auto w-20 h-20 rounded-2xl bg-indigo-50 border border-indigo-100 text-indigo-600 flex items-center justify-center mb-6 shadow-sm">
          <MapPinOff className="w-10 h-10" />
        </div>

        {/* Status Code & Headings */}
        <span className="inline-block text-xs font-extrabold uppercase tracking-widest text-indigo-600 bg-indigo-50 border border-indigo-200/60 px-3 py-1 rounded-full mb-3">
          404 &bull; Page Not Found
        </span>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2">
          Destination Unreachable
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-sm mx-auto mb-8">
          The operations page or resource you requested does not exist, was moved, or
          you may have entered an outdated URL route.
        </p>

        {/* Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-sm font-semibold transition cursor-pointer"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Go Back</span>
          </button>

          {isUserLoggedIn ? (
            <button
              type="button"
              onClick={() => navigate(ROUTES.DASHBOARD)}
              className="btn-primary-indigo w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Operations Dashboard</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate(ROUTES.LOGIN)}
              className="btn-primary-indigo w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl text-white text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Partner Login</span>
            </button>
          )}
        </div>

        {/* Footer Support Tagline */}
        <p className="text-xs text-slate-400 mt-8 border-t border-slate-100 pt-4">
          HireD Corporate Fleet Platform &bull; Need help? Contact ops desk.
        </p>
      </div>
    </div>
  );
};

export default NotFoundView;
