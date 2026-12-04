import { Component, type ReactNode } from 'react'

/** If a screen throws (for example a code file that failed to load), show the fallback, not a blank page. */
export class ScreenBoundary extends Component<{ fallback: ReactNode; children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    return this.state.failed ? this.props.fallback : this.props.children
  }
}
