import { Component, type ErrorInfo, type ReactNode } from 'react';
import { logAppError } from '../lib/errorLogger';
import { COPY, getInitialLanguage } from '../lib/i18n';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = { hasError: false };

  public static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    logAppError('ui', error, 'error-boundary');
    if (import.meta.env.DEV) {
      console.error('UI ErrorBoundary caught:', error.message, info.componentStack);
    }
  }

  private handleReload = (): void => {
    window.location.reload();
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      const lang = getInitialLanguage();
      const t = COPY[lang];
      return (
        <main
          dir={lang === 'ar' ? 'rtl' : 'ltr'}
          className="min-h-screen bg-[#F6F8FB] flex items-center justify-center p-6"
        >
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-2xl p-8 text-center">
            <h1 className="text-xl font-bold text-slate-900">{t.errorUnexpectedTitle}</h1>
            <p className="mt-3 text-sm text-slate-600 leading-relaxed">{t.errorUnexpectedBody}</p>
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-6 inline-flex items-center justify-center px-5 py-2.5 rounded-lg bg-[#1D4ED8] hover:bg-[#1E40AF] text-white text-sm font-medium transition-colors cursor-pointer"
            >
              {t.reloadPage}
            </button>
          </div>
        </main>
      );
    }

    return this.props.children;
  }
}
