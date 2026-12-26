import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { BarChart3, Home, Radio, Sparkles, Trophy } from 'lucide-react';

export function MobileBottomNav() {
  const location = useLocation();
  const isHome = location.pathname === '/';
  const isPredict =
    location.pathname === '/predictions' ||
    (location.pathname.startsWith('/matches/') && location.search.includes('predictions'));
  const isLeaderboard =
    location.pathname.startsWith('/matches/') && location.search.includes('leaderboard');
  const isAI = location.pathname.startsWith('/matches/') && location.search.includes('ai');
  const isLive = location.pathname.startsWith('/matches/') && !isPredict && !isLeaderboard && !isAI;

  const items = [
    { label: 'Home', to: '/', icon: Home, active: isHome },
    { label: 'Live', to: '/matches/demo', icon: Radio, active: isLive },
    { label: 'Predict', to: '/predictions', icon: Trophy, active: isPredict },
    { label: 'Leaderboard', to: '/matches/demo?tab=leaderboard', icon: BarChart3, active: isLeaderboard },
    { label: 'AI', to: '/matches/demo?tab=ai', icon: Sparkles, active: isAI }
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)] shadow-lg"
    >
      <div className="grid grid-cols-5 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              to={item.to}
              className={`relative flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
                item.active ? 'text-[#FF6B1A] font-bold' : 'text-[#111D48] hover:text-[#FF6B1A]'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.label}</span>
              {item.active ? (
                <span className="absolute bottom-1 w-8 h-[3px] rounded-full bg-[#FF6B1A]" aria-hidden="true" />
              ) : null}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
