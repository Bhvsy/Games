import React from 'react';
import { RotateCcw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  title?: string;
  onReset?: () => void;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  public static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || 'An unexpected runtime error occurred.',
    };
  }

  public componentDidCatch(error: Error) {
    console.error('BHVSY ARCADE ErrorBoundary caught:', error);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    this.props.onReset?.();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[260px] flex-col items-center justify-center rounded-2xl border border-rose-500/30 bg-[#0E1424] p-6 text-center">
          <h3 className="font-display text-lg font-bold text-white">
            {this.props.title || 'Stage Recovery Needed'}
          </h3>
          <p className="mt-2 max-w-md text-sm text-slate-400">{this.state.message}</p>
          <button
            type="button"
            onClick={this.handleReload}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <RotateCcw className="h-4 w-4" />
            Reload Game
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
