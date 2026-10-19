import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Car,
  Compass,
  ArrowLeft,
  LayoutDashboard,
  LogIn,
  MapPinOff,
  AlertTriangle,
} from 'lucide-react';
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
    <div
      className="min-h-screen w-full flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-slate-50 relative overflow-hidden font-sans"
      style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
    >
      {/* Ambient Driver HUD Glow Accents */}
      <div
        className="pointer-events-none absolute -top-40 -right-40 w-96 h-96 rounded-full bg-indigo-100/60 blur-3xl"
        aria-hidden="true"
      />
      <div
        className="pointer-events-none absolute -bottom-40 -left-40 w-96 h-96 rounded-full bg-blue-100/50 blur-3xl"
        aria-hidden="true"
      />

      {/* Main Glass Card */}
      <div className="relative max-w-lg w-full bg-white rounded-3xl shadow-2xl border border-slate-200/90 p-7 sm:p-10 flex flex-col items-center text-center z-10 overflow-hidden">
        {/* Top Accent Road Line */}
        <div
          className="absolute top-0 left-0 right-0 h-1.5 bg-gradient-to-r from-indigo-500 via-blue-500 to-indigo-600"
          aria-hidden="true"
        />

        {/* Driver Navigation Motif Icon */}
        <div className="relative mb-5 flex items-center justify-center">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-tr from-indigo-50 via-blue-50 to-indigo-100/60 border border-indigo-100 text-indigo-600 flex items-center justify-center shadow-inner transition-transform duration-300 hover:scale-105">
            <Car className="w-10 h-10 text-indigo-600" />
          </div>
          <div
            className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-amber-500 text-white flex items-center justify-center shadow-md border-2 border-white"
            title="Detour alert"
          >
            <AlertTriangle className="w-3.5 h-3.5" />
          </div>
        </div>

        {/* Status Badge Pill */}
        <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full text-xs font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200/80 mb-3.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
          </span>
          <span>404 &bull; Route Not Found</span>
        </div>

        {/* Headline & Driving Storytelling Copy */}
        <h1 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight mb-2.5">
          Looks like you've taken a wrong turn
        </h1>
        <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto mb-6">
          Our corporate fleet GPS couldn't locate this destination. The page may have
          taken an off-road detour, moved to an updated terminal, or the URL route was
          misdirected.
        </p>

        {/* Route Telemetry Visual Metaphor */}
        <div className="w-full bg-slate-50 border border-slate-200/80 rounded-2xl p-4 mb-7 text-left shadow-2xs">
          <div className="flex items-center justify-between text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2.5">
            <span className="flex items-center gap-1.5">
              <Compass className="w-3.5 h-3.5 text-indigo-500" />
              Fleet GPS Telemetry
            </span>
            <span className="text-amber-600 font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
              Off Course
            </span>
          </div>

          <div className="flex items-center gap-2 text-xs text-slate-700 font-medium">
            <div className="flex items-center gap-1.5 shrink-0 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-900 font-semibold shadow-2xs">
              <span className="w-2 h-2 rounded-full bg-indigo-500" />
              <span>Fleet Hub</span>
            </div>

            <div className="flex-1 flex items-center justify-center min-w-[70px]">
              <div className="h-0.5 flex-1 border-t-2 border-dashed border-slate-300" />
              <span className="mx-1.5 px-2 py-0.5 text-[10px] font-bold text-amber-700 bg-amber-100 rounded-md shrink-0">
                404 Detour
              </span>
              <div className="h-0.5 flex-1 border-t-2 border-dashed border-slate-300" />
            </div>

            <div className="flex items-center gap-1.5 shrink-0 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200 text-slate-400 shadow-2xs">
              <MapPinOff className="w-3.5 h-3.5 text-amber-500" />
              <span>Unknown</span>
            </div>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 w-full">
          <button
            type="button"
            onClick={() => navigate(-1)}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 active:bg-slate-100 text-slate-700 text-sm font-semibold transition cursor-pointer shadow-xs hover:border-slate-400"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Reverse Route</span>
          </button>

          {isUserLoggedIn ? (
            <button
              type="button"
              onClick={() => navigate(ROUTES.DASHBOARD)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <LayoutDashboard className="w-4 h-4" />
              <span>Return to Fleet Hub</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => navigate(ROUTES.LOGIN)}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-sm font-bold shadow-md hover:shadow-lg transition cursor-pointer"
            >
              <LogIn className="w-4 h-4" />
              <span>Partner Sign In</span>
            </button>
          )}
        </div>

        {/* Quick Driver Booking Shortcuts */}
        {isUserLoggedIn && (
          <div className="flex items-center justify-center gap-3.5 mt-5 text-xs text-slate-500 font-medium">
            <span>Need a ride?</span>
            <button
              type="button"
              onClick={() => navigate(ROUTES.BOOK_DRIVER)}
              className="text-indigo-600 hover:text-indigo-700 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <Car className="w-3.5 h-3.5" />
              <span>Book a Driver</span>
            </button>
            <span className="text-slate-300">&bull;</span>
            <button
              type="button"
              onClick={() => navigate(ROUTES.MY_REQUESTS)}
              className="text-indigo-600 hover:text-indigo-700 font-bold hover:underline cursor-pointer"
            >
              <span>My Trip Requests</span>
            </button>
          </div>
        )}

        {/* Footer Support Tagline */}
        <div className="w-full border-t border-slate-100 pt-5 mt-7 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-400 gap-2">
          <span>HireD Corporate Fleet Platform</span>
          <span className="inline-flex items-center gap-1.5 text-slate-500 font-medium">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            24/7 Operations Desk Active
          </span>
        </div>
      </div>
    </div>
  );
};

export default NotFoundView;
