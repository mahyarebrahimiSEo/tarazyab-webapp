"use client";

import React, { createContext, useContext, useState } from "react";
import { ThemeProvider } from "next-themes";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { FriendlyApiErrorShape } from "@/lib/api";
import { FriendlyErrorModal } from "./ui/friendly-error-modal";

interface UiContextValue {
  showError: (err: FriendlyApiErrorShape, onRetry?: () => void) => void;
  showToast: (msg: string, type?: "success" | "info" | "warn") => void;
}

const UiContext = createContext<UiContextValue>({
  showError: () => {},
  showToast: () => {},
});

export function useUiFeedback() {
  return useContext(UiContext);
}

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 25_000,
            refetchOnWindowFocus: false,
            retry: 1,
          },
        },
      })
  );

  const [modalError, setModalError] = useState<{
    error: FriendlyApiErrorShape;
    onRetry?: () => void;
  } | null>(null);

  const [toast, setToast] = useState<{
    msg: string;
    type: "success" | "info" | "warn";
  } | null>(null);

  const showError = (err: FriendlyApiErrorShape, onRetry?: () => void) => {
    setModalError({ error: err, onRetry });
  };

  const showToast = (msg: string, type: "success" | "info" | "warn" = "success") => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 4000);
  };

  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <UiContext.Provider value={{ showError, showToast }}>
          {children}

          <FriendlyErrorModal
            error={modalError?.error || null}
            onClose={() => setModalError(null)}
            onRetry={modalError?.onRetry}
          />

          {toast && (
            <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 sm:left-auto sm:right-6 sm:max-w-sm z-50 no-print">
              <div
                className={`px-4 py-3 rounded-md border text-body-sm font-label shadow-lg backdrop-blur-md flex items-center gap-2.5 ${
                  toast.type === "warn"
                    ? "bg-amber-500/15 border-amber-500/40 text-amber-200"
                    : "bg-dark-surface-container/95 border-electric-cyan/50 text-dark-on-surface"
                }`}
              >
                <span className="w-2 h-2 rounded-full bg-electric-cyan cyan-dot-glow shrink-0" />
                <span>{toast.msg}</span>
              </div>
            </div>
          )}
        </UiContext.Provider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}
