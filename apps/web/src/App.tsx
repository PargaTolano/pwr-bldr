import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Component, type ReactNode, useState } from "react";
import { createBrowserRouter, type RouteObject, RouterProvider } from "react-router";
import { Toaster } from "./components/ui/sonner";
import { UNEXPECTED } from "./lib/errorMessages";
import { routes } from "./routes";

class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  render() {
    return this.state.failed ? <p role="alert" className="p-8 text-body text-danger">{UNEXPECTED}</p> : this.props.children;
  }
}

export const createQueryClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });

const withFallback = (items: RouteObject[]): RouteObject[] =>
  items.map((route) => ({ ...route, errorElement: <p role="alert" className="p-8 text-body text-danger">{UNEXPECTED}</p> }));

export function App() {
  const [client] = useState(createQueryClient);
  const [router] = useState(() => createBrowserRouter(withFallback(routes)));
  return (
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <RouterProvider router={router} />
        <Toaster theme="dark" />
      </QueryClientProvider>
    </ErrorBoundary>
  );
}
