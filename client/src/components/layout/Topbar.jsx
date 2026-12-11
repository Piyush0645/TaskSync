import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bell,
  ChevronDown,
  LogOut,
  Menu,
  Moon,
  Search,
  Settings,
  Sun,
  User as UserIcon,
  Wifi,
  WifiOff,
  CheckSquare,
  FolderKanban,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useWorkspace } from '../../context/WorkspaceContext';
import { useTheme } from '../../context/ThemeContext';
import { useSocket } from '../../context/SocketContext';
import { notificationAPI, searchAPI } from '../../api/endpoints';
import { Avatar } from '../common/Avatar';
import { formatRelativeTime } from '../../utils/dateUtils';

export function Topbar({ onOpenMobileMenu }) {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const {
    workspaces,
    activeWorkspace,
    selectWorkspace,
    unreadCount,
    setUnreadCount,
  } = useWorkspace();
  const { theme, toggleTheme } = useTheme();
  const { connected } = useSocket();

  const [wsDropdownOpen, setWsDropdownOpen] = useState(false);
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [recentNotifications, setRecentNotifications] = useState([]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [searching, setSearching] = useState(false);

  const searchRef = useRef(null);
  const wsRef = useRef(null);
  const notifRef = useRef(null);
  const profileRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchRef.current && !searchRef.current.contains(e.target)) {
        setSearchResults(null);
      }
      if (wsRef.current && !wsRef.current.contains(e.target)) {
        setWsDropdownOpen(false);
      }
      if (notifRef.current && !notifRef.current.contains(e.target)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (searchQuery.trim().length < 2) {
      setSearchResults(null);
      return;
    }
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const { data } = await searchAPI.global(searchQuery.trim());
        setSearchResults(data.results);
      } catch {
        setSearchResults(null);
      } finally {
        setSearching(false);
      }
    }, 280);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const openNotificationsDropdown = async () => {
    const next = !notifOpen;
    setNotifOpen(next);
    if (next) {
      try {
        const { data } = await notificationAPI.list({ limit: 6 });
        setRecentNotifications(data.notifications || []);
        setUnreadCount(data.unreadCount || 0);
      } catch {
        // Ignore
      }
    }
  };

  const handleMarkAllRead = async () => {
    try {
      await notificationAPI.markAllRead();
      setUnreadCount(0);
      setRecentNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    } catch {
      // Ignore
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md lg:px-6 dark:border-slate-800 dark:bg-slate-900/90">
      <div className="flex items-center gap-3">
        <button
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100 lg:hidden dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Open menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        {/* Workspace selector */}
        <div className="relative" ref={wsRef}>
          <button
            onClick={() => setWsDropdownOpen((o) => !o)}
            className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm font-medium text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
          >
            <span className="max-w-[140px] truncate sm:max-w-[190px]">
              {activeWorkspace?.name || 'Select Workspace'}
            </span>
            <ChevronDown className="h-4 w-4 text-slate-400" />
          </button>

          {wsDropdownOpen && (
            <div className="absolute left-0 mt-2 w-64 rounded-xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Your Workspaces
              </p>
              <div className="max-h-60 overflow-y-auto">
                {workspaces.map((ws) => (
                  <button
                    key={ws._id}
                    onClick={() => {
                      selectWorkspace(ws._id);
                      setWsDropdownOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-sm transition ${
                      ws._id === activeWorkspace?._id
                        ? 'bg-indigo-50 font-semibold text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300'
                        : 'text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="truncate">{ws.name}</span>
                    <span className="ml-2 text-[11px] text-slate-400">{ws.role}</span>
                  </button>
                ))}
              </div>
              <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                <Link
                  to="/workspaces"
                  onClick={() => setWsDropdownOpen(false)}
                  className="block rounded-lg px-2.5 py-1.5 text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/50"
                >
                  Manage Workspaces
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* Global Search Bar */}
        <div className="relative hidden md:block md:w-72 lg:w-96" ref={searchRef}>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search tasks, projects, teammates..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pl-9 pr-3 text-sm text-slate-800 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500/20 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:focus:bg-slate-900"
          />

          {searchResults && (
            <div className="absolute left-0 right-0 mt-2 max-h-96 overflow-y-auto rounded-xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              {searching ? (
                <p className="p-3 text-xs text-slate-500">Searching...</p>
              ) : searchResults.tasks.length === 0 &&
                searchResults.projects.length === 0 &&
                searchResults.members.length === 0 ? (
                <p className="p-3 text-xs text-slate-500">No matching results found.</p>
              ) : (
                <div className="space-y-3">
                  {searchResults.tasks.length > 0 && (
                    <div>
                      <p className="px-2 py-1 text-[11px] font-semibold uppercase text-slate-400">
                        Tasks
                      </p>
                      {searchResults.tasks.map((t) => (
                        <button
                          key={t._id}
                          onClick={() => {
                            setSearchResults(null);
                            setSearchQuery('');
                            navigate(`/tasks/${t._id}`);
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <CheckSquare className="h-4 w-4 shrink-0 text-indigo-500" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                              {t.title}
                            </p>
                            <p className="truncate text-xs text-slate-400">
                              {t.workspaceId?.name} • {t.status}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.projects.length > 0 && (
                    <div>
                      <p className="px-2 py-1 text-[11px] font-semibold uppercase text-slate-400">
                        Projects
                      </p>
                      {searchResults.projects.map((p) => (
                        <button
                          key={p._id}
                          onClick={() => {
                            if (p.workspaceId?._id) selectWorkspace(p.workspaceId._id);
                            setSearchResults(null);
                            setSearchQuery('');
                            navigate('/projects');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <FolderKanban className="h-4 w-4 shrink-0 text-blue-500" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                              {p.name}
                            </p>
                            <p className="truncate text-xs text-slate-400">
                              {p.workspaceId?.name}
                            </p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                  {searchResults.members.length > 0 && (
                    <div>
                      <p className="px-2 py-1 text-[11px] font-semibold uppercase text-slate-400">
                        Members
                      </p>
                      {searchResults.members.map((m) => (
                        <button
                          key={m._id}
                          onClick={() => {
                            setSearchResults(null);
                            setSearchQuery('');
                            navigate('/team');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm hover:bg-slate-50 dark:hover:bg-slate-800"
                        >
                          <Avatar user={m} size="xs" />
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                              {m.name}
                            </p>
                            <p className="truncate text-xs text-slate-400">{m.email}</p>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Right side actions */}
      <div className="flex items-center gap-2">
        <span
          className={`hidden items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium sm:inline-flex ${
            connected
              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
              : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'
          }`}
          title={connected ? 'Real-time sync connected' : 'Reconnecting...'}
        >
          {connected ? <Wifi className="h-3.5 w-3.5" /> : <WifiOff className="h-3.5 w-3.5" />}
          {connected ? 'Live' : 'Offline'}
        </span>

        {/* Theme Switcher */}
        <button
          onClick={toggleTheme}
          className="rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          aria-label="Toggle theme"
          title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
        >
          {theme === 'dark' ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
        </button>

        {/* Notifications Bell */}
        <div className="relative" ref={notifRef}>
          <button
            onClick={openNotificationsDropdown}
            className="relative rounded-xl p-2 text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
            aria-label="Notifications"
          >
            <Bell className="h-5 w-5" />
            {unreadCount > 0 && (
              <span className="absolute right-1 top-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-600 px-1 text-[10px] font-bold text-white">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2 w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="flex items-center justify-between px-2.5 py-2">
                <span className="text-sm font-semibold text-slate-900 dark:text-white">
                  Notifications
                </span>
                {unreadCount > 0 && (
                  <button
                    onClick={handleMarkAllRead}
                    className="text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    Mark all read
                  </button>
                )}
              </div>
              <div className="max-h-72 space-y-1 overflow-y-auto">
                {recentNotifications.length === 0 ? (
                  <p className="px-3 py-6 text-center text-xs text-slate-500">
                    You are all caught up!
                  </p>
                ) : (
                  recentNotifications.map((n) => (
                    <button
                      key={n._id}
                      onClick={async () => {
                        if (!n.isRead) {
                          await notificationAPI.markRead(n._id);
                          setUnreadCount((c) => Math.max(0, c - 1));
                        }
                        setNotifOpen(false);
                        navigate(n.link || '/notifications');
                      }}
                      className={`w-full rounded-xl px-3 py-2 text-left text-xs transition ${
                        n.isRead
                          ? 'text-slate-600 hover:bg-slate-50 dark:text-slate-400 dark:hover:bg-slate-800'
                          : 'bg-indigo-50/70 font-medium text-slate-900 hover:bg-indigo-50 dark:bg-indigo-950/40 dark:text-slate-100'
                      }`}
                    >
                      <p className="leading-snug">{n.message}</p>
                      <span className="mt-1 block text-[11px] text-slate-400">
                        {formatRelativeTime(n.createdAt)}
                      </span>
                    </button>
                  ))
                )}
              </div>
              <div className="mt-1 border-t border-slate-100 pt-1 dark:border-slate-800">
                <Link
                  to="/notifications"
                  onClick={() => setNotifOpen(false)}
                  className="block rounded-lg px-3 py-1.5 text-center text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                >
                  View all notifications
                </Link>
              </div>
            </div>
          )}
        </div>

        {/* User Profile Menu */}
        <div className="relative" ref={profileRef}>
          <button
            onClick={() => setProfileOpen((o) => !o)}
            className="flex items-center gap-2 rounded-xl p-1 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <Avatar user={user} size="sm" />
            <span className="hidden text-left text-sm font-medium text-slate-700 md:block dark:text-slate-200">
              {user?.name?.split(' ')[0]}
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2 w-56 rounded-2xl border border-slate-200 bg-white p-1.5 shadow-xl dark:border-slate-700 dark:bg-slate-900">
              <div className="border-b border-slate-100 px-3 py-2 dark:border-slate-800">
                <p className="truncate text-sm font-semibold text-slate-900 dark:text-white">
                  {user?.name}
                </p>
                <p className="truncate text-xs text-slate-500">{user?.email}</p>
              </div>
              <Link
                to="/settings"
                onClick={() => setProfileOpen(false)}
                className="mt-1 flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <UserIcon className="h-4 w-4" /> Profile & Settings
              </Link>
              <Link
                to="/workspaces"
                onClick={() => setProfileOpen(false)}
                className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 dark:text-slate-300 dark:hover:bg-slate-800"
              >
                <Settings className="h-4 w-4" /> Workspaces
              </Link>
              <button
                onClick={handleLogout}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-4 w-4" /> Sign Out
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
