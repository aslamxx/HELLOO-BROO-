import React from 'react';
import { RefreshCw, ShieldAlert } from 'lucide-react';

interface ErrorBoundaryProps {
  children: React.ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    let readableMessage = error?.message || 'An unexpected display error occurred.';
    try {
      const parsed = JSON.parse(readableMessage) as { error?: string; operationType?: string };
      if (parsed && typeof parsed.error === 'string') {
        readableMessage = parsed.error.includes('Missing or insufficient permissions')
          ? 'Your cloud sync session needs permission refresh. Please reload or sign in again.'
          : parsed.error;
      }
    } catch {
      // keep original message
    }
    return {
      hasError: true,
      message: readableMessage,
    };
  }

  componentDidCatch(error: Error) {
    console.error('EON ErrorBoundary caught:', error);
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="h-[100dvh] w-full flex items-center justify-center bg-[#08080A] text-[#F4F4F6] px-5 py-8">
        <div className="max-w-md w-full rounded-2xl eon-smoked-surface p-6 text-center space-y-4">
          <div className="mx-auto w-12 h-12 rounded-full bg-[#A855F7]/15 border border-[#A855F7]/40 flex items-center justify-center text-[#A855F7]">
            <ShieldAlert className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display text-lg font-medium text-[#F4F4F6]">
              AEON hit a display snag
            </h1>
            <p className="text-sm text-[#A1A1AA] leading-relaxed">
              {this.state.message}
            </p>
          </div>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="uai-btn-primary inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-sm font-medium touch-manipulation"
          >
            <RefreshCw className="w-4 h-4" />
            Reload AEON
          </button>
        </div>
      </div>
    );
  }
}
