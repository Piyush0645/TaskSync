import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  KanbanSquare,
  Layers,
  ShieldCheck,
  Users,
  Zap,
  BarChart3,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LandingPage() {
  const { isAuthenticated } = useAuth();

  return (
    <div className="min-h-screen bg-white text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <header className="sticky top-0 z-20 border-b border-slate-100 bg-white/85 backdrop-blur-md dark:border-slate-800 dark:bg-slate-950/85">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Layers className="h-5 w-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">TaskSync</span>
          </Link>

          <div className="flex items-center gap-3">
            {isAuthenticated ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
              >
                Open Dashboard <ArrowRight className="h-4 w-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/login"
                  className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  Sign In
                </Link>
                <Link
                  to="/register"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
                >
                  Get Started <ArrowRight className="h-4 w-4" />
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      <main>
        {/* Hero */}
        <section className="relative overflow-hidden py-20 sm:py-28">
          <div className="mx-auto max-w-5xl px-4 text-center sm:px-6">
            <span className="inline-flex items-center gap-2 rounded-full border border-indigo-200 bg-indigo-50 px-3.5 py-1 text-xs font-semibold text-indigo-700 dark:border-indigo-900 dark:bg-indigo-950/60 dark:text-indigo-300">
              <Zap className="h-3.5 w-3.5" /> Real-Time Collaborative Workspace Platform
            </span>
            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl dark:text-white">
              Ship projects faster with{' '}
              <span className="text-indigo-600 dark:text-indigo-400">real-time sync</span>
            </h1>
            <p className="mx-auto mt-6 max-w-2xl text-lg leading-relaxed text-slate-600 dark:text-slate-300">
              TaskSync brings multi-workspace management, drag-and-drop Kanban boards, role-based
              permissions, live activity timelines, and instant Socket.IO updates into one
              clean engineering workspace.
            </p>
            <div className="mt-9 flex flex-wrap items-center justify-center gap-4">
              <Link
                to={isAuthenticated ? '/dashboard' : '/register'}
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-indigo-600/20 hover:bg-indigo-700"
              >
                {isAuthenticated ? 'Go to Dashboard' : 'Create Free Workspace'}
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-6 py-3.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Sign In to Team
              </Link>
            </div>
          </div>
        </section>

        {/* Features */}
        <section className="border-t border-slate-100 bg-slate-50/70 py-20 dark:border-slate-800 dark:bg-slate-900/40">
          <div className="mx-auto max-w-6xl px-4 sm:px-6">
            <div className="text-center">
              <h2 className="text-2xl font-bold sm:text-3xl">
                Built for modern engineering teams
              </h2>
              <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                Everything needed to plan, assign, track, and deliver software together.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  icon: KanbanSquare,
                  title: 'Drag-and-Drop Kanban',
                  desc: 'Move tasks smoothly across To Do, In Progress, In Review, and Completed with optimistic updates and automatic rollback.',
                },
                {
                  icon: Zap,
                  title: 'Socket.IO Live Sync',
                  desc: 'Every task update, comment, notification, and online presence change broadcasts instantly to authorized workspace rooms.',
                },
                {
                  icon: ShieldCheck,
                  title: 'Role-Based Access Control',
                  desc: 'Enforce Owner, Admin, and Member permissions strictly on the Express & MongoDB backend.',
                },
                {
                  icon: BarChart3,
                  title: 'Real-Time Analytics',
                  desc: 'Interactive Recharts dashboards showing completion rates, team workload, and weekly sprint velocity.',
                },
                {
                  icon: Users,
                  title: 'Multi-Workspace Invites',
                  desc: 'Create multiple workspaces, generate secure expiring invite links, and switch teams in one click.',
                },
                {
                  icon: CheckCircle2,
                  title: 'Activity & Deadlines',
                  desc: 'Chronological audit trail, subtask checklists, overdue highlighting, and a unified deadline calendar.',
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/70 dark:text-indigo-400">
                    <feat.icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-base font-semibold">{feat.title}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-slate-500 dark:text-slate-400">
                    {feat.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-100 py-8 text-center text-xs text-slate-500 dark:border-slate-800">
        TaskSync — Real-Time Collaborative Task Manager (MERN Stack + Socket.IO)
      </footer>
    </div>
  );
}
