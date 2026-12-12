import React from 'react';

interface HeaderProps {
  activeView: 'upload' | 'reconstructing' | 'studio';
  onNavigateHome: () => void;
  onTriggerUpload: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  activeView,
  onNavigateHome,
  onTriggerUpload,
}) => {
  return (
    <header className="sticky top-0 z-30 bg-[#F7F6F2]/95 backdrop-blur-sm border-b border-[#E5E3DD]">
      <div className="max-w-[1440px] mx-auto px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single text element wordmark */}
        <button
          type="button"
          onClick={onNavigateHome}
          className="text-lg font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1D4ED8]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          LivingPoster
        </button>

        {/* Zone 2: Clean single-line navigation links */}
        <nav
          aria-label="Primary Navigation"
          className="hidden md:flex items-center gap-7 text-sm font-medium text-[#66645E]"
        >
          {activeView === 'upload' ? (
            <>
              <a
                href="#compiler-workflow"
                className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
              >
                How It Works
              </a>
              <a
                href="#sample-templates"
                className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
              >
                Sample Templates
              </a>
              <a
                href="#capabilities"
                className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0"
              >
                Capabilities
              </a>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={onNavigateHome}
                className="hover:text-[#141413] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Upload Screen
              </button>
              <span className="text-[#C8C5BC]" aria-hidden="true">
                /
              </span>
              <span className="text-[#141413] whitespace-nowrap shrink-0">
                {activeView === 'reconstructing' ? 'Compiling Template' : 'Template Studio'}
              </span>
            </>
          )}
        </nav>

        {/* Zone 3: Single primary CTA */}
        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onTriggerUpload}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#141413] rounded-lg hover:bg-[#2B2B29] transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1D4ED8]"
          >
            {activeView === 'studio' ? 'Upload another design' : 'Bring your design to life'}
          </button>
        </div>
      </div>
    </header>
  );
};
