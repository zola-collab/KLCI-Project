import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error?.message || 'Ralat tidak dijangka berlaku.',
    };
  }

  render() {
    if (this.state.hasError) {
      let readableMessage = this.state.message;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) {
          readableMessage = parsed.error;
        }
      } catch {
        // Not JSON
      }

      return (
        <div className="min-h-screen bg-background text-on-background flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface-container rounded-2xl border border-tertiary-container/40 p-6 space-y-4">
            <div className="flex items-center gap-3 text-tertiary">
              <AlertTriangle className="w-6 h-6 shrink-0" />
              <h1 className="text-lg font-bold font-display text-on-surface">
                BursaTrack System Error
              </h1>
            </div>
            <p className="text-sm text-on-surface-variant leading-relaxed">
              {readableMessage || 'An unexpected error occurred.'}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="w-full py-2.5 px-4 rounded-xl bg-primary-container text-on-primary-container font-semibold text-sm flex items-center justify-center gap-2 hover:bg-primary transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reload Application</span>
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
