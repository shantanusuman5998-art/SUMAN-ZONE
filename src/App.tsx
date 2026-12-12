import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Footer } from './components/layout/Footer.tsx';
import { Navbar } from './components/layout/Navbar.tsx';
import AdminPage from './pages/Admin/AdminPage.tsx';
import ChallengesPage from './pages/Challenges/ChallengesPage.tsx';
import DashboardPage from './pages/Dashboard/DashboardPage.tsx';
import GameDetailsPage from './pages/GameDetails/GameDetailsPage.tsx';
import GamesPage from './pages/Games/GamesPage.tsx';
import HomePage from './pages/Home/HomePage.tsx';
import LeaderboardPage from './pages/Leaderboard/LeaderboardPage.tsx';
import LoginPage from './pages/Login/LoginPage.tsx';
import ProfilePage from './pages/Profile/ProfilePage.tsx';
import RegisterPage from './pages/Register/RegisterPage.tsx';
import { AuthProvider, useAuth } from './store/AuthContext.tsx';

function ProtectedRoute({ children }: { children: React.ReactNode }) {
  const { isFullyAuthenticated, loading } = useAuth();
  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-slate-400">
        Verifying SUMAN ZONE session...
      </div>
    );
  }
  if (!isFullyAuthenticated) {
    return <Navigate to="/login" replace />;
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <div className="flex min-h-screen flex-col bg-[#070B14] text-slate-100">
          <Navbar />
          <main className="flex-1">
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <HomePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/games"
                element={
                  <ProtectedRoute>
                    <GamesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/games/:slug"
                element={
                  <ProtectedRoute>
                    <GameDetailsPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/challenges"
                element={
                  <ProtectedRoute>
                    <ChallengesPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/leaderboard"
                element={
                  <ProtectedRoute>
                    <LeaderboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/dashboard"
                element={
                  <ProtectedRoute>
                    <DashboardPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/profile"
                element={
                  <ProtectedRoute>
                    <ProfilePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/admin"
                element={
                  <ProtectedRoute>
                    <AdminPage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </main>
          <Footer />
        </div>
      </BrowserRouter>
    </AuthProvider>
  );
}
