export function PriorityBadge({ priority }) {
  const styles = {
    Low: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    Medium: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    High: 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    Urgent: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        styles[priority] || styles.Medium
      }`}
    >
      {priority}
    </span>
  );
}

export function StatusBadge({ status }) {
  const styles = {
    'To Do': 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    'In Progress': 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    'In Review': 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
    Completed: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    Planning: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
    Active: 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300',
    'On Hold': 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${
        styles[status] || styles['To Do']
      }`}
    >
      {status}
    </span>
  );
}

export function RoleBadge({ role }) {
  const styles = {
    Owner: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-300',
    Admin: 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300',
    Member: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300',
  };
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${
        styles[role] || styles.Member
      }`}
    >
      {role}
    </span>
  );
}
