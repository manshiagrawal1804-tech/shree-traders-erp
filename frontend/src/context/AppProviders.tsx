import type { ReactNode } from "react";
import { BrowserRouter } from "react-router-dom";
import { Toaster } from "react-hot-toast";

interface AppProvidersProps {
  children: ReactNode;
}

export function AppProviders({ children }: AppProvidersProps) {
  return (
    <BrowserRouter>
      {children}
      <Toaster position="top-right" />
    </BrowserRouter>
  );
}
