import React from 'react';
import { AlertTriangle, RefreshCw, Home, ChevronDown, ChevronUp } from 'lucide-react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    this.setState({ errorInfo });
    console.error('Pulse ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  handleReset = () => {
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false,
    });
  };

  handleReload = () => {
    window.location.reload();
  };

  handleGoHome = () => {
    window.location.href = '/';
  };

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) {
        return this.props.fallback;
      }

      const isDev = process.env.NODE_ENV === 'development' || Boolean(import.meta.env?.DEV);

      return (
        <div className="min-h-screen w-full bg-app flex items-center justify-center p-4 select-none">
          {/* Subtle background glow */}
          <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-pulse-900/20 via-surface to-surface pointer-events-none" />

          <div className="relative w-full max-w-lg p-6 sm:p-8 rounded-3xl glass border border-border shadow-2xl backdrop-blur-2xl text-center space-y-6 animate-fade-in">
            {/* Icon with glowing pulse */}
            <div className="mx-auto w-16 h-16 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center shadow-lg shadow-rose-500/10">
              <AlertTriangle className="w-8 h-8 text-rose-400" />
            </div>

            {/* Header copy */}
            <div className="space-y-2">
              <h1 className="text-xl sm:text-2xl font-bold text-primary tracking-tight">
                Something went wrong
              </h1>
              <p className="text-xs sm:text-sm text-secondary leading-relaxed max-w-sm mx-auto">
                Pulse encountered an unexpected issue while rendering this view. Your messages and
                account data remain completely safe.
              </p>
            </div>

            {/* Actions */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={this.handleReload}
                className="btn-primary w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold flex items-center justify-center gap-2 shadow-lg shadow-pulse-600/30 hover:scale-[1.02] active:scale-[0.98] transition"
                title="Reload"
              >
                <RefreshCw className="w-4 h-4" />
                <span>Reload</span>
              </button>

              <button
                type="button"
                onClick={this.handleReset}
                className="w-full sm:w-auto px-5 py-2.5 rounded-xl text-sm font-semibold text-secondary bg-input hover:bg-hover hover:text-primary border border-border transition flex items-center justify-center gap-2"
              >
                <span>Try Again</span>
              </button>
            </div>

            {/* Error Details (Collapsible) */}
            {this.state.error && (
              <div className="pt-2 text-left border-t border-border">
                <button
                  type="button"
                  onClick={() => this.setState((prev) => ({ showDetails: !prev.showDetails }))}
                  className="w-full flex items-center justify-between text-xs text-muted hover:text-secondary py-1 transition"
                >
                  <span>Technical details</span>
                  {this.state.showDetails ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {this.state.showDetails && (
                  <div className="mt-2 p-3 rounded-xl bg-black/40 border border-border text-[11px] font-mono text-rose-300/90 overflow-x-auto max-h-40 leading-relaxed">
                    <p className="font-bold">{this.state.error.toString()}</p>
                    {this.state.errorInfo?.componentStack && (
                      <pre className="text-muted mt-1 whitespace-pre-wrap text-[10px]">
                        {this.state.errorInfo.componentStack}
                      </pre>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
