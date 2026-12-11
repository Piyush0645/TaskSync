const COLORS = [
  'bg-indigo-600',
  'bg-blue-600',
  'bg-emerald-600',
  'bg-amber-600',
  'bg-rose-600',
  'bg-violet-600',
  'bg-cyan-600',
];

function getColorForName(name = '') {
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return COLORS[Math.abs(hash) % COLORS.length];
}

export function Avatar({ user, size = 'md', showOnline = false, isOnline = false }) {
  const name = user?.name || 'User';
  const initials = name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('');

  const sizeClass =
    size === 'xs'
      ? 'h-6 w-6 text-[10px]'
      : size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
      ? 'h-12 w-12 text-base'
      : size === 'xl'
      ? 'h-16 w-16 text-xl'
      : 'h-9 w-9 text-xs';

  const dotSize =
    size === 'xs' || size === 'sm' ? 'h-2 w-2' : 'h-2.5 w-2.5';

  return (
    <div className="relative inline-flex shrink-0">
      {user?.avatar ? (
        <img
          src={user.avatar}
          alt={name}
          className={`${sizeClass} rounded-full object-cover ring-2 ring-white dark:ring-slate-900`}
        />
      ) : (
        <div
          className={`${sizeClass} ${getColorForName(
            name
          )} flex items-center justify-center rounded-full font-semibold text-white ring-2 ring-white dark:ring-slate-900`}
          title={name}
        >
          {initials || 'U'}
        </div>
      )}
      {showOnline && (
        <span
          className={`absolute bottom-0 right-0 block ${dotSize} rounded-full ring-2 ring-white dark:ring-slate-900 ${
            isOnline ? 'bg-emerald-500' : 'bg-slate-400'
          }`}
          title={isOnline ? 'Online' : 'Offline'}
        />
      )}
    </div>
  );
}
