import { Component, ErrorInfo, ReactNode } from "react";

interface Props { children: ReactNode }
interface State { failed: boolean }

/** Keeps a rendering error (for example a piece of the app that failed to download) from turning the page blank. */
export default class ErrorBoundary extends Component<Props, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State { return { failed: true }; }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error("[ui]", error, info.componentStack);
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div className="page" style={{ textAlign: "center", paddingTop: "3rem" }}>
        <p className="big" style={{ marginBottom: ".4rem" }}>Something went wrong.</p>
        <p className="muted" style={{ marginTop: 0 }}>เกิดข้อผิดพลาด กรุณาโหลดหน้าใหม่</p>
        <button className="primary" onClick={() => window.location.reload()}>Reload · โหลดใหม่</button>
      </div>
    );
  }
}
