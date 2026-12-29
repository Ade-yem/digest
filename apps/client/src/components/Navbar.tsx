import { NavLink } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { useTheme } from '../hooks/useTheme';
import { useDigest } from '../hooks/useDigest';
import { BellIcon, BellOffIcon, LogoutIcon, MoonIcon, SpeakerIcon, SpeakerOffIcon, SunIcon } from './icons';

const iconBtnClasses =
  'flex h-9 w-9 items-center justify-center rounded-md text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-ink-50 dark:focus-visible:ring-accent-300';

const desktopNavLinkClasses = ({ isActive }: { isActive: boolean }) =>
  `rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 dark:focus-visible:ring-accent-300 ${
    isActive
      ? 'bg-accent-600 text-white dark:bg-accent-500'
      : 'text-ink-500 hover:bg-ink-100 hover:text-ink-900 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-ink-50'
  }`;

export function Navbar() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { push, voice } = useDigest();

  return (
    <header className="sticky top-0 z-10 border-b border-ink-200/80 bg-ink-50/95 backdrop-blur dark:border-ink-700/80 dark:bg-ink-950/95">
      <div className="mx-auto flex h-14 max-w-2xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-center gap-4">
          <NavLink
            to="/digest/today"
            className="flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 rounded-sm"
          >
            <img
              src="/logo.jpg"
              alt="Updater logo"
              className="h-7 w-7 shrink-0 rounded-sm object-cover"
            />
            <span className="font-headline text-lg font-semibold tracking-tight text-ink-900 dark:text-ink-50">
              Updater
            </span>
          </NavLink>

          <nav className="hidden items-center gap-1 sm:flex" aria-label="Primary">
            <NavLink to="/digest/today" className={desktopNavLinkClasses}>
              Today
            </NavLink>
            <NavLink to="/digest/history" className={desktopNavLinkClasses}>
              Archive
            </NavLink>
            <NavLink to="/settings" className={desktopNavLinkClasses}>
              Settings
            </NavLink>
          </nav>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            className={iconBtnClasses}
          >
            {theme === 'dark' ? <SunIcon className="h-4 w-4" /> : <MoonIcon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={push.toggle}
            disabled={!push.supported || push.permission === 'denied'}
            aria-pressed={push.enabled}
            aria-label={push.enabled ? 'Turn off push notifications' : 'Turn on push notifications'}
            title={
              !push.supported
                ? 'Not supported in this browser'
                : push.permission === 'denied'
                  ? 'Notifications are blocked in your browser settings'
                  : undefined
            }
            className={iconBtnClasses}
          >
            {push.enabled ? <BellIcon className="h-4 w-4" /> : <BellOffIcon className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={voice.toggle}
            disabled={!voice.supported}
            aria-pressed={voice.enabled}
            aria-label={voice.enabled ? 'Turn off voice announcements' : 'Turn on voice announcements'}
            title={!voice.supported ? 'Not supported in this browser' : undefined}
            className={iconBtnClasses}
          >
            {voice.enabled ? <SpeakerIcon className="h-4 w-4" /> : <SpeakerOffIcon className="h-4 w-4" />}
          </button>

          {user?.email && (
            <NavLink
              to="/settings"
              className="hidden max-w-[9rem] truncate px-2 text-xs font-medium text-ink-500 hover:text-ink-900 dark:text-ink-300 dark:hover:text-ink-50 md:inline"
            >
              {user.name || user.email}
            </NavLink>
          )}

          <button
            type="button"
            onClick={logout}
            aria-label="Log out"
            className="flex h-9 items-center gap-1.5 rounded-md px-2.5 text-sm font-medium text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent-600 dark:text-ink-300 dark:hover:bg-ink-800 dark:hover:text-ink-50"
          >
            <LogoutIcon className="h-4 w-4" />
            <span className="hidden sm:inline">Log out</span>
          </button>
        </div>
      </div>
    </header>
  );
}

const mobileTabClasses = ({ isActive }: { isActive: boolean }) =>
  `flex flex-col items-center justify-center gap-0.5 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent-600 ${
    isActive
      ? 'text-accent-600 dark:text-accent-300'
      : 'text-ink-500 hover:text-ink-900 dark:text-ink-300 dark:hover:text-ink-50'
  }`;

export function BottomNav() {
  return (
    <nav
      aria-label="Mobile primary"
      className="fixed inset-x-0 bottom-0 z-20 border-t border-ink-250 bg-white/95 backdrop-blur sm:hidden dark:border-ink-700 dark:bg-ink-900/95"
    >
      <div className="mx-auto grid h-16 max-w-2xl grid-cols-3">
        <NavLink to="/digest/today" className={mobileTabClasses}>
          {({ isActive }) => (
            <>
              <span
                className="material-symbols-outlined text-[22px]"
                style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                today
              </span>
              <span>Today</span>
            </>
          )}
        </NavLink>

        <NavLink to="/digest/history" className={mobileTabClasses}>
          {({ isActive }) => (
            <>
              <span
                className="material-symbols-outlined text-[22px]"
                style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                inventory_2
              </span>
              <span>Archive</span>
            </>
          )}
        </NavLink>

        <NavLink to="/settings" className={mobileTabClasses}>
          {({ isActive }) => (
            <>
              <span
                className="material-symbols-outlined text-[22px]"
                style={isActive ? { fontVariationSettings: "'FILL' 1" } : undefined}
                aria-hidden="true"
              >
                tune
              </span>
              <span>Settings</span>
            </>
          )}
        </NavLink>
      </div>
    </nav>
  );
}
