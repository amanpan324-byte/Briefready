import { ClerkProvider, useAuth } from "@clerk/react";
import { dark } from "@clerk/ui/themes";
import { useEffect, useState, type ReactNode } from "react";
import { useNavigate } from "react-router-dom";
import { setAuthTokenGetter } from "@/lib/api";

interface ClerkConfig {
  enabled: boolean;
  publishable_key: string;
  proxy_url: string;
}

function AuthTokenBridge({ children }: { children: ReactNode }) {
  const { getToken } = useAuth();
  useEffect(() => {
    setAuthTokenGetter(() => getToken());
    return () => setAuthTokenGetter(null);
  }, [getToken]);
  return children;
}

export default function ClerkAuthProvider({ children }: { children: ReactNode }) {
  const navigate = useNavigate();
  const [config, setConfig] = useState<ClerkConfig | null>(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async (attempt = 0) => {
      try {
        const cfg = (await (await fetch("/api/clerk/config")).json()) as ClerkConfig;
        if (cfg.enabled) return cancelled || setConfig(cfg);
      } catch {
        // Retry while the backend is restarting.
      }
      if (cancelled) return;
      if (attempt >= 20) return setUnavailable(true);
      window.setTimeout(() => load(attempt + 1), 1500);
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  if (unavailable) {
    return <div className="flex min-h-svh items-center justify-center bg-[#080808] p-6 text-sm text-[#B3B3B3]" data-testid="auth-unavailable-message">Sign-in is unavailable right now. Refresh to try again.</div>;
  }
  if (!config) return <div className="min-h-svh bg-[#080808]" data-testid="auth-loading-shell" />;
  return (
    <ClerkProvider
      publishableKey={config.publishable_key}
      proxyUrl={config.proxy_url || undefined}
      appearance={{ theme: dark, variables: { colorPrimary: "#E50914", colorBackground: "#141414", colorForeground: "#FFFFFF", colorInput: "#1C1C1C", colorBorder: "rgba(255,255,255,.14)", borderRadius: "0.75rem", fontFamily: "Geist Variable" }, captcha: { theme: "dark" } }}
      routerPush={(to) => navigate(to)}
      routerReplace={(to) => navigate(to, { replace: true })}
      signInUrl="/sign-in"
      signUpUrl="/sign-up"
      signInFallbackRedirectUrl="/app"
      signUpFallbackRedirectUrl="/app"
      afterSignOutUrl="/"
    >
      <AuthTokenBridge>{children}</AuthTokenBridge>
    </ClerkProvider>
  );
}
