import { Component, type ErrorInfo, type ReactNode } from 'react'
import { AlertTriangle, RefreshCw } from 'lucide-react'

interface Props {
  children: ReactNode
}

interface State {
  error: Error | null
}

/**
 * Catches render-time crashes so a bad record in one page never leaves the
 * whole app as a white screen in production.
 */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { error: null }

  static getDerivedStateFromError(error: Error): State {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info.componentStack)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <div className="flex min-h-screen items-center justify-center bg-cream p-6">
        <div className="w-full max-w-md rounded-2xl border-2 border-ink bg-white p-6 shadow-card">
          <span className="grid h-11 w-11 place-items-center rounded-xl border-2 border-ink bg-red-50 text-red-600 shadow-pop">
            <AlertTriangle className="h-5 w-5" />
          </span>
          <h1 className="mt-4 font-display text-xl font-extrabold tracking-tight text-ink">
            Something broke on this screen
          </h1>
          <p className="mt-1.5 text-sm font-semibold leading-relaxed text-ink-soft">
            Nothing was saved twice — reload and try again. If it keeps happening, send this message
            to contact@aise.com.
          </p>
          <pre className="mt-3 max-h-28 overflow-auto rounded-xl bg-cream-dark p-3 text-[11px] font-semibold text-ink-soft">
            {this.state.error.message}
          </pre>
          <div className="mt-4 flex gap-2">
            <button
              onClick={() => {
                this.setState({ error: null })
                window.location.reload()
              }}
              className="btn-primary flex items-center gap-2 text-sm"
            >
              <RefreshCw className="h-4 w-4" />
              Reload
            </button>
            <a href="/dashboard" className="btn-secondary text-sm">
              Go to dashboard
            </a>
          </div>
        </div>
      </div>
    )
  }
}
