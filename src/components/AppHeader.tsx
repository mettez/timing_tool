import { useState } from 'react';
import { CalendarDays, LogOut, Shield, User as UserIcon, Users } from 'lucide-react';
import { useAuth } from '../contexts/useAuth';

interface AppHeaderProps {
  onOpenUserManagement: () => void;
  onNavigateHome?: () => void;
}

export default function AppHeader({
  onOpenUserManagement,
  onNavigateHome,
}: AppHeaderProps) {
  const { user, profile, isAdmin, logout } = useAuth();
  const [loggingOut, setLoggingOut] = useState(false);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await logout();
    } finally {
      setLoggingOut(false);
    }
  };

  const displayEmail = profile?.email || user?.email || '';

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-30">
      <div className="max-w-6xl mx-auto px-4 md:px-8 py-3 flex flex-wrap items-center justify-between gap-4">
        <button
          type="button"
          onClick={onNavigateHome}
          className="flex items-center gap-3 text-left hover:opacity-85 transition-opacity"
        >
          <CalendarDays className="w-7 h-7 text-blue-600 shrink-0" />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 leading-tight">
              Technische Planning Tool
            </h1>
            <p className="text-xs text-slate-500">CC De Werft</p>
          </div>
        </button>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2.5 bg-slate-50 border border-slate-200 rounded-lg px-3 py-1.5">
            <span className="text-sm text-slate-700 font-medium truncate max-w-[220px]">
              {displayEmail}
            </span>
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold px-2 py-0.5 rounded-full ${
                isAdmin
                  ? 'bg-indigo-100 text-indigo-800'
                  : 'bg-slate-200 text-slate-700'
              }`}
            >
              {isAdmin ? (
                <>
                  <Shield className="w-3 h-3" />
                  Beheerder
                </>
              ) : (
                <>
                  <UserIcon className="w-3 h-3" />
                  Huurder
                </>
              )}
            </span>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={onOpenUserManagement}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 border border-indigo-200 rounded-lg transition-colors"
            >
              <Users className="w-4 h-4" />
              Gebruikersbeheer
            </button>
          )}

          <button
            type="button"
            onClick={handleLogout}
            disabled={loggingOut}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors disabled:opacity-50"
          >
            <LogOut className="w-4 h-4" />
            {loggingOut ? 'Uitloggen...' : 'Uitloggen'}
          </button>
        </div>
      </div>
    </header>
  );
}
