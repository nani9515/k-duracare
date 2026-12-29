import { Component } from 'react';

/** Keeps navigation usable if one page fails. */
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() { return { failed: true }; }

  componentDidUpdate(prev) {
    if (this.state.failed && prev.resetKey !== this.props.resetKey) this.setState({ failed: false });
  }

  componentDidCatch(error) { console.error('Page failed to render', error); }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="surface mx-auto mt-10 max-w-lg p-8 text-center" role="alert">
        <h1 className="text-xl font-semibold">This page could not load</h1>
        <p className="mt-2 text-sm text-ink-2">Nothing you entered elsewhere was lost. Try again, or open another page from the menu.</p>
        <button type="button" className="btn-primary mt-5" onClick={() => window.location.reload()}>Try again</button>
      </div>
    );
  }
}
