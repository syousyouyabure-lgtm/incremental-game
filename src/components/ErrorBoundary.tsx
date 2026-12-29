import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  error: Error | null;
  info: string;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null, info: '' };

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ error, info: errorInfo.componentStack ?? '' });
  }

  render() {
    if (this.state.error) {
      return (
        <div style={{ padding: '16px', background: '#fff8e8', color: '#382315', fontFamily: 'monospace', minHeight: '100dvh' }}>
          <h2 style={{ margin: '0 0 8px' }}>エラーが発生しました</h2>
          <pre style={{ whiteSpace: 'pre-wrap', fontSize: '12px', background: '#fde6e4', padding: '10px', border: '2px solid #942a24' }}>
            {this.state.error.name}: {this.state.error.message}
            {'\n'}
            {this.state.error.stack}
            {'\n'}
            {this.state.info}
          </pre>
          <button
            type="button"
            onClick={() => window.location.reload()}
            style={{ marginTop: '10px', padding: '8px 14px', fontWeight: 700 }}
          >
            再読み込み
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
