import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Calendar as CalendarIcon } from 'lucide-react';
import { taskAPI } from '../api/endpoints';
import { useWorkspace } from '../context/WorkspaceContext';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { isTaskOverdue } from '../utils/dateUtils';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage() {
  const { activeWorkspaceId } = useWorkspace();
  const [currentMonth, setCurrentMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadTasks = useCallback(async () => {
    if (!activeWorkspaceId) {
      setTasks([]);
      setLoading(false);
      return;
    }
    try {
      const { data } = await taskAPI.list(activeWorkspaceId);
      setTasks((data.tasks || []).filter((t) => Boolean(t.dueDate)));
    } finally {
      setLoading(false);
    }
  }, [activeWorkspaceId]);

  useEffect(() => {
    setLoading(true);
    loadTasks();
  }, [loadTasks]);

  const calendarCells = useMemo(() => {
    const year = currentMonth.getFullYear();
    const month = currentMonth.getMonth();
    const firstDayIndex = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();

    const cells = [];
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push(null);
    }
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(new Date(year, month, d));
    }
    return cells;
  }, [currentMonth]);

  const tasksByDay = useMemo(() => {
    const map = new Map();
    for (const t of tasks) {
      const key = new Date(t.dueDate).toISOString().slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(t);
    }
    return map;
  }, [tasks]);

  const prevMonth = () =>
    setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() - 1, 1));
  const nextMonth = () =>
    setCurrentMonth((d) => new Date(d.getFullYear(), d.getMonth() + 1, 1));

  if (loading) return <LoadingSpinner label="Loading deadline calendar..." />;

  const todayKey = new Date().toISOString().slice(0, 10);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Deadline Calendar
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Track upcoming and overdue task deadlines across your workspace.
          </p>
        </div>

        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-2 py-1.5 dark:border-slate-800 dark:bg-slate-900">
          <button
            onClick={prevMonth}
            className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Previous month"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center text-sm font-semibold">
            {currentMonth.toLocaleDateString('en-US', {
              month: 'long',
              year: 'numeric',
            })}
          </span>
          <button
            onClick={nextMonth}
            className="rounded-lg p-1.5 hover:bg-slate-100 dark:hover:bg-slate-800"
            aria-label="Next month"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="grid grid-cols-7 border-b border-slate-100 bg-slate-50 text-center text-xs font-semibold uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-800/50">
          {DAYS.map((d) => (
            <div key={d} className="py-3">
              {d}
            </div>
          ))}
        </div>

        <div className="grid grid-cols-7 divide-x divide-y divide-slate-100 dark:divide-slate-800">
          {calendarCells.map((dateObj, idx) => {
            if (!dateObj) {
              return (
                <div
                  key={`empty-${idx}`}
                  className="min-h-[110px] bg-slate-50/40 dark:bg-slate-950/30"
                />
              );
            }
            const dateKey = dateObj.toISOString().slice(0, 10);
            const dayTasks = tasksByDay.get(dateKey) || [];
            const isToday = dateKey === todayKey;

            return (
              <div key={dateKey} className="min-h-[110px] p-2">
                <div className="flex items-center justify-between">
                  <span
                    className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold ${
                      isToday
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-700 dark:text-slate-300'
                    }`}
                  >
                    {dateObj.getDate()}
                  </span>
                </div>
                <div className="mt-1.5 space-y-1">
                  {dayTasks.slice(0, 3).map((t) => {
                    const overdue = isTaskOverdue(t);
                    return (
                      <Link
                        key={t._id}
                        to={`/tasks/${t._id}`}
                        className={`block truncate rounded-md px-1.5 py-1 text-[11px] font-medium transition ${
                          t.status === 'Completed'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                            : overdue
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                            : 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300'
                        }`}
                        title={t.title}
                      >
                        {t.title}
                      </Link>
                    );
                  })}
                  {dayTasks.length > 3 && (
                    <span className="block px-1 text-[10px] text-slate-400">
                      +{dayTasks.length - 3} more
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {tasks.length === 0 && (
        <div className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-3 text-xs text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          <CalendarIcon className="h-4 w-4 text-indigo-500" />
          Add due dates to tasks to visualize them on this calendar.
        </div>
      )}
    </div>
  );
}
