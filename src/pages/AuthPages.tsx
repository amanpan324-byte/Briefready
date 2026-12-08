import { SignIn, SignUp } from "@clerk/react";
import { Link } from "react-router-dom";
import type { ReactNode } from "react";

export function SignInPage() { return <AuthFrame title="Welcome back"><SignIn routing="path" path="/sign-in" signUpUrl="/sign-up" withSignUp /></AuthFrame>; }
export function SignUpPage() { return <AuthFrame title="Start with clarity"><SignUp routing="path" path="/sign-up" signInUrl="/sign-in" /></AuthFrame>; }
export function ForgotPasswordPage() { return <AuthFrame title="Reset your access"><div className="rounded-2xl border border-white/10 bg-[#141414] p-7 text-center"><p className="text-sm leading-7 text-[#B3B3B3]" data-testid="forgot-password-copy">Password reset is handled securely by Clerk from the sign-in flow.</p><Link to="/sign-in" className="mt-5 inline-flex rounded-lg bg-[#E50914] px-4 py-2.5 text-sm font-semibold" data-testid="forgot-password-sign-in-link">Return to sign in</Link></div></AuthFrame>; }

function AuthFrame({ children, title }: { children: ReactNode; title: string }) { return <div className="relative flex min-h-svh items-center justify-center overflow-hidden bg-[#080808] px-4 py-12" data-testid="auth-page"><div className="absolute left-1/2 top-0 h-[460px] w-[700px] -translate-x-1/2 rounded-full bg-red-600/10 blur-[120px]" /><Link to="/" className="absolute left-6 top-6 flex items-center gap-2 text-sm font-bold tracking-[.16em]" data-testid="auth-brand-link"><span className="grid h-8 w-8 place-items-center rounded-lg bg-[#E50914]">B</span> BRIEFREADY</Link><div className="relative z-10 flex w-full max-w-[430px] flex-col items-center"><p className="mb-5 text-xs font-semibold uppercase tracking-[.22em] text-red-500" data-testid="auth-overline">{title}</p>{children}</div></div>; }
