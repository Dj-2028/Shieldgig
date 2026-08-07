import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { AuthProvider } from './context/AuthContext';
import { WalletProvider } from './context/WalletContext';
import AuthGate from './components/AuthGate';
import LoginPage from './pages/LoginPage';
import OnboardingPage from './pages/OnboardingPage';
import DashboardPage from './pages/DashboardPage';
import ClaimFormPage from './pages/ClaimFormPage';
import ClaimDetailPage from './pages/ClaimDetailPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <WalletProvider>
          <AnimatePresence mode="wait">
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route
                path="/onboarding"
                element={
                  <AuthGate>
                    <OnboardingPage />
                  </AuthGate>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <AuthGate>
                    <DashboardPage />
                  </AuthGate>
                }
              />
              <Route
                path="/claim/new"
                element={
                  <AuthGate>
                    <ClaimFormPage />
                  </AuthGate>
                }
              />
              <Route
                path="/claim/:id"
                element={
                  <AuthGate>
                    <ClaimDetailPage />
                  </AuthGate>
                }
              />
              <Route path="*" element={<Navigate to="/login" replace />} />
            </Routes>
          </AnimatePresence>
        </WalletProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
