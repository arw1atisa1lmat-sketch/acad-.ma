import React from 'react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'An unexpected error occurred.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#071224] text-slate-100 flex items-center justify-center p-6">
          <div className="max-w-lg w-full border border-[#D4AF37]/40 bg-[#0B192E] rounded-2xl p-8 space-y-4">
            <h1 className="font-display text-2xl font-bold text-[#D4AF37]">ACADÉ.MA</h1>
            <p className="text-sm text-slate-300 leading-relaxed">
              A protective system boundary caught an error while loading this view.
            </p>
            <div className="text-xs font-mono-tabular bg-[#071224] border border-slate-800 rounded-lg p-3 text-amber-300 overflow-x-auto">
              {this.state.message}
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-[#071224] font-semibold text-sm hover:opacity-90 transition-opacity"
            >
              Reload Application
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
