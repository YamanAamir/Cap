import { Component } from 'react';
import RefreshNotice from './RefreshNotice';
import { clearDesigns } from '../lib/designStorage';

const CRASH_KEY = 'studentlife_last_crash';

// Without this, any render error leaves the customer on an empty white page.
export default class ErrorBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error, info) {
    console.error('Configurator crashed:', error, info?.componentStack);
    try {
      // Crashing again right after a refresh: the saved design itself may be the cause.
      if (Date.now() - Number(sessionStorage.getItem(CRASH_KEY)) < 60000) clearDesigns();
      sessionStorage.setItem(CRASH_KEY, String(Date.now()));
    } catch { /* storage unavailable */ }
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return <RefreshNotice title="Noget gik galt">Opdater siden for at fortsætte.</RefreshNotice>;
  }
}
