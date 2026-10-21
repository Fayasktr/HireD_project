import React from 'react';
import { FileText, Bookmark } from 'lucide-react';

export const DraftsEmptyState: React.FC = () => {
  return (
    <div className="drafts-empty-state-wrapper">
      <div className="drafts-empty-icon-circle">
        <FileText size={22} className="text-amber-600" strokeWidth={1.8} />
      </div>
      <p className="drafts-empty-title">No Saved Drafts Yet</p>
      <p className="drafts-empty-desc">
        You don't have any saved driver order drafts.
      </p>
      <div className="drafts-empty-hint-card">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-slate-800 mb-1">
          <Bookmark size={12} className="text-amber-600 shrink-0" />
          <span>How to Save a Draft:</span>
        </div>
        <p className="text-[11px] text-slate-500 leading-relaxed m-0">
          Fill in any form fields and click <strong className="text-slate-700">"Save as Draft Template"</strong> in the sidebar to resume your order anytime.
        </p>
      </div>
    </div>
  );
};
