import React from 'react';

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error('K-DuraCare ErrorBoundary caught an error:', error, errorInfo);
  }

  handleReload = () => {
    this.setState({ hasError: false, error: null });
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-well p-6 text-ink">
          <div className="max-w-md w-full bg-surface rounded-xl p-8 shadow-md border border-line text-center space-y-4">
            <div className="w-14 h-14 bg-crit-soft text-crit-ink rounded-xl flex items-center justify-center mx-auto">
              <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
            </div>
            <h2 className="text-xl font-bold text-accent-ink">Application Recovered</h2>
            <p className="text-xs text-ink-2 leading-relaxed">
              K-DuraCare encountered a temporary display glitch. All patient and hospital records remain secure in the database.
            </p>
            {this.state.error?.message && (
              <div className="p-3 bg-well border border-line rounded-lg text-left font-mono text-[11px] text-ink-2 overflow-x-auto max-h-24">
                {this.state.error.message}
              </div>
            )}
            <div className="pt-2 flex gap-3">
              <button
                onClick={this.handleReload}
                className="flex-1 py-2.5 px-4 bg-accent hover:bg-accent text-[#FFFFFF] text-xs font-semibold rounded-lg shadow-xs transition-all"
              >
                Reload Dashboard
              </button>
              <button
                onClick={() => {
                  window.location.href = '/dashboard';
                }}
                className="py-2.5 px-4 bg-well border border-line hover:bg-well text-accent-ink text-xs font-semibold rounded-lg transition-all"
              >
                Home
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
