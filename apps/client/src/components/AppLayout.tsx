import { Outlet } from 'react-router-dom';
import { BottomNav, Navbar } from './Navbar';

export function AppLayout() {
  return (
    <div className="min-h-screen bg-ink-50 text-ink-900 dark:bg-ink-950 dark:text-ink-100">
      <Navbar />
      <main className="mx-auto max-w-2xl px-4 pt-6 pb-24 sm:px-6 sm:pb-12">
        <Outlet />
      </main>
      <BottomNav />
    </div>
  );
}
