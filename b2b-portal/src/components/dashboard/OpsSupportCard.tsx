import React from 'react';
import { Phone, MessageSquare, Headphones } from 'lucide-react';

export const OpsSupportCard: React.FC = () => {
  return (
    <div
      id="support-section"
      className="surface-card p-5 bg-gradient-to-br from-indigo-50/70 via-blue-50/40 to-white border-indigo-100"
      aria-label="Dedicated Operations Support Desk"
    >
      <div className="flex items-center gap-1.5 text-[10px] font-black text-indigo-700 uppercase tracking-widest mb-1.5">
        <Headphones size={13} className="text-indigo-600" />
        <span>Dedicated Ops Support Desk &bull; 24/7 Active</span>
      </div>

      <h3 className="font-bold text-sm text-slate-900 mb-1.5">
        Need Immediate Dispatch Help?
      </h3>

      <p className="text-[11.5px] text-slate-600 leading-relaxed mb-3.5">
        Flight delays, last-minute VIP passenger changes, or emergency driver reassignments? Connect directly with your dedicated HireD operations controller.
      </p>

      <div className="flex flex-col sm:flex-row items-center gap-2.5">
        <a
          href="tel:+918040008899"
          className="w-full sm:flex-1 h-10 px-3 bg-white hover:bg-slate-50 border border-indigo-200 text-indigo-700 text-xs font-bold rounded-xl shadow-2xs flex items-center justify-center gap-1.5 transition text-center no-underline hover:no-underline"
        >
          <Phone size={14} className="text-indigo-600" />
          <span>Call Ops: +91 80 4000 8899</span>
        </a>

        <a
          href="https://wa.me/918040008899?text=Hello%20HireD%20Ops%20Desk,%20requesting%20urgent%20B2B%20dispatch%20assistance."
          target="_blank"
          rel="noopener noreferrer"
          className="w-full sm:flex-1 h-10 px-3 bg-[#25D366] hover:bg-[#20BD5A] text-white text-xs font-bold rounded-xl shadow-2xs flex items-center justify-center gap-1.5 transition text-center no-underline hover:no-underline"
        >
          <MessageSquare size={14} />
          <span>WhatsApp Dispatch Desk</span>
        </a>
      </div>
    </div>
  );
};

export default OpsSupportCard;
