import { Routes, Route } from "react-router-dom";
import { SignInPage, SignUpPage, ForgotPasswordPage } from "@/pages/AuthPages";
import ClerkAuthProvider from "@/components/auth/ClerkAuthProvider";
import ProtectedRoute from "@/components/auth/ProtectedRoute";
import AppShell from "@/components/layout/AppShell";
import Landing from "@/pages/Landing";
import Dashboard from "@/pages/Dashboard";
import NewBrief from "@/pages/NewBrief";
import ProjectDetail from "@/pages/ProjectDetail";
import AIStudio from "@/pages/AIStudio";
import Templates from "@/pages/Templates";
import SharePage from "@/pages/SharePage";
import { UtilityPage } from "@/pages/UtilityPages";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <ClerkAuthProvider>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/sign-in/*" element={<SignInPage />} />
        <Route path="/sign-up/*" element={<SignUpPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/share/:token" element={<SharePage />} />
        <Route path="/about" element={<Landing />} />
        <Route path="/contact" element={<Landing />} />
        <Route path="/app" element={<ProtectedRoute><AppShell><Dashboard /></AppShell></ProtectedRoute>} />
        <Route path="/projects" element={<ProtectedRoute><AppShell><Dashboard /></AppShell></ProtectedRoute>} />
        <Route path="/projects/new" element={<ProtectedRoute><AppShell><NewBrief /></AppShell></ProtectedRoute>} />
        <Route path="/projects/:id" element={<ProtectedRoute><AppShell><ProjectDetail /></AppShell></ProtectedRoute>} />
        <Route path="/ai-studio" element={<ProtectedRoute><AppShell><AIStudio /></AppShell></ProtectedRoute>} />
        <Route path="/templates" element={<AppShell><Templates /></AppShell>} />
        <Route path="/profile" element={<ProtectedRoute><AppShell><UtilityPage type="profile" /></AppShell></ProtectedRoute>} />
        <Route path="/settings" element={<ProtectedRoute><AppShell><UtilityPage type="settings" /></AppShell></ProtectedRoute>} />
        <Route path="/notifications" element={<ProtectedRoute><AppShell><UtilityPage type="notifications" /></AppShell></ProtectedRoute>} />
      </Routes>
    </ClerkAuthProvider>
  );
}
