import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Home, Radio, Trophy, User } from 'lucide-react';
import { useAuth } from '../context/AuthContext.jsx';

export function MobileBottomNav() {
  const { user, isAdmin } = useAuth();
  const location = useLocation();
  const isHome = location.pathname === '/';
  const isPredict =
    location.pathname.startsWith('/matches/') && location.search.includes('predictions');
  const isLive = location.pathname.startsWith('/matches/') && !isPredict;
  const profileTo = user ? (isAdmin ? '/admin' : '/matches/demo?tab=predictions') : '/login';
  const isProfile =
    location.pathname === '/login' ||
    location.pathname === '/signup' ||
    location.pathname === '/admin';

  const items = [
    { label: 'Home', to: '/', icon: Home, active: isHome },
    { label: 'Live', to: '/matches/demo', icon: Radio, active: isLive },
    { label: 'Predict', to: '/matches/demo?tab=predictions', icon: Trophy, active: isPredict },
    { label: user ? 'Account' : 'Profile', to: profileTo, icon: User, active: isProfile }
  ];

  return (
    <nav
      aria-label="Mobile bottom navigation"
      className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 pb-[env(safe-area-inset-bottom)] shadow-lg"
    >
      <div className="grid grid-cols-4 h-16">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              to={item.to}
              className={`flex flex-col items-center justify-center gap-1 text-[10px] font-semibold transition ${
                item.active ? 'text-brand font-bold' : 'text-slate-500 hover:text-slate-900'
              }`}
            >
              <Icon className="w-5 h-5" aria-hidden="true" />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
