import { EmptyState } from "@handijitcom/ui-native";
import { Component } from "react";
import type { ErrorInfo, ReactElement, ReactNode } from "react";

import { useAppLabels } from "../labels/AppLabelsProvider";
import type { Logger } from "../logger/create-logger";
import { FullScreen } from "./FullScreen";

export type ErrorBoundaryFallbackProps = {
  error: unknown;
  /** Renders the children again. */
  reset: () => void;
};

export type ErrorBoundaryProps = {
  children: ReactNode;
  /** Writes every caught render error at `error` level. */
  logger?: Logger;
  /** Also called for every caught render error, e.g. to send it to a crash reporter. */
  onError?: (error: unknown, componentStack: string | undefined) => void;
  /** Replaces the default screen (EmptyState, error tone, with a retry). */
  fallback?: (props: ErrorBoundaryFallbackProps) => ReactNode;
};

type ErrorBoundaryState = { error: unknown; hasError: boolean };

const ErrorScreen = ({ reset }: ErrorBoundaryFallbackProps): ReactElement => {
  const labels = useAppLabels();
  return (
    <FullScreen testID="app-native-error-screen">
      <EmptyState
        tone="error"
        title={labels.errorTitle}
        description={labels.errorDescription}
        onRetry={reset}
      />
    </FullScreen>
  );
};

/**
 * The root error boundary: a render error shows a recoverable screen instead of a blank app.
 * Put it inside `ThemeProvider` (the screen uses ui-native) and above everything that can fail.
 */
export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  override state: ErrorBoundaryState = { error: undefined, hasError: false };

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    return { error, hasError: true };
  }

  override componentDidCatch(error: unknown, info: ErrorInfo): void {
    const componentStack = info.componentStack ?? undefined;
    this.props.logger?.error("Render error caught by the error boundary", {
      error,
      componentStack,
    });
    try {
      this.props.onError?.(error, componentStack);
    } catch {
      // A failing reporter must not take the recovery screen down.
    }
  }

  reset = (): void => {
    this.setState({ error: undefined, hasError: false });
  };

  override render(): ReactNode {
    if (!this.state.hasError) return this.props.children;
    const props = { error: this.state.error, reset: this.reset };
    return this.props.fallback ? (
      this.props.fallback(props)
    ) : (
      <ErrorScreen {...props} />
    );
  }
}
