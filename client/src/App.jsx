import React from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.jsx';
import { ToastProvider } from './context/ToastContext.jsx';
import { BackendWakeupBanner } from './components/BackendWakeupBanner.jsx';
import { MatchListPage } from './pages/MatchListPage.jsx';
import { LiveMatchesPage } from './pages/LiveMatchesPage.jsx';
import { PredictionsPage } from './pages/PredictionsPage.jsx';
import { LeaderboardPage } from './pages/LeaderboardPage.jsx';
import { InningsSummariesPage } from './pages/InningsSummariesPage.jsx';
import { RankingsPage } from './pages/RankingsPage.jsx';
import { NewsPage } from './pages/NewsPage.jsx';
import { MatchCentre } from './pages/MatchCentre.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { SignupPage } from './pages/SignupPage.jsx';
import { AdminPage } from './pages/AdminPage.jsx';
import { NotFoundPage } from './pages/NotFoundPage.jsx';

class AppErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, message: error?.message || 'Unexpected application error.' };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F1F5FF] p-4 text-[#111D48]">
          <div className="w-full max-w-md rounded-2xl border border-[#DCE4F2] bg-white p-6 text-center shadow-sm">
            <h1 className="font-display text-2xl font-bold uppercase tracking-wide">
              Something went wrong
            </h1>
            <p className="mt-2 text-sm text-[#64748B]">{this.state.message}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#FFB800] px-5 py-2.5 text-sm font-semibold text-[#111D48] transition hover:brightness-105"
            >
              Retry & Reload
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  return (
    <AppErrorBoundary>
      <AuthProvider>
        <ToastProvider>
          <BrowserRouter>
            <BackendWakeupBanner />
            <Routes>
              <Route path="/" element={<MatchListPage />} />
              <Route path="/matches" element={<LiveMatchesPage />} />
              <Route path="/predictions" element={<PredictionsPage />} />
              <Route path="/leaderboard" element={<LeaderboardPage />} />
              <Route path="/ai-insights" element={<InningsSummariesPage />} />
              <Route path="/rankings" element={<RankingsPage />} />
              <Route path="/news" element={<NewsPage />} />
              <Route path="/matches/:id" element={<MatchCentre />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route path="/admin" element={<AdminPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </BrowserRouter>
        </ToastProvider>
      </AuthProvider>
    </AppErrorBoundary>
  );
}

export default App;
