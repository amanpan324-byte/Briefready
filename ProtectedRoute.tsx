import { useAuth } from "@clerk/react";
import { Navigate } from "react-router-dom";
import type { ReactNode } from "react";

export default function ProtectedRoute({ children }: { children: ReactNode }) {
  const { isLoaded, isSignedIn } = useAuth();
  if (!isLoaded) return <div className="min-h-svh bg-[#080808]" data-testid="protected-route-loading" />;
  return isSignedIn ? children : <Navigate to="/sign-in" replace />;
}
