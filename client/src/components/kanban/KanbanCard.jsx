import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { Calendar, CheckSquare, GripVertical, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { PriorityBadge } from '../common/Badge';
import { Avatar } from '../common/Avatar';
import { formatDate, isTaskOverdue, isTaskDueSoon } from '../../utils/dateUtils';

export function KanbanCard({ task, canDrag = true, isOverlay = false }) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task._id,
    data: { type: 'task', task },
    disabled: !canDrag,
  });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  const overdue = isTaskOverdue(task);
  const dueSoon = isTaskDueSoon(task);
  const completedSubtasks = (task.subtasks || []).filter((s) => s.completed).length;
  const totalSubtasks = (task.subtasks || []).length;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`group rounded-xl border bg-white p-3.5 shadow-sm transition-shadow hover:shadow-md dark:bg-slate-900 ${
        isDragging ? 'opacity-40' : ''
      } ${
        isOverlay
          ? 'rotate-1 border-indigo-400 shadow-xl ring-2 ring-indigo-500/20'
          : overdue
          ? 'border-rose-200 dark:border-rose-900/70'
          : 'border-slate-200 dark:border-slate-800'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <PriorityBadge priority={task.priority} />
          {task.labels?.slice(0, 2).map((label) => (
            <span
              key={label}
              className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300"
            >
              {label}
            </span>
          ))}
        </div>
        {canDrag && (
          <button
            type="button"
            {...attributes}
            {...listeners}
            className="cursor-grab rounded p-1 text-slate-400 opacity-60 hover:bg-slate-100 hover:opacity-100 active:cursor-grabbing dark:hover:bg-slate-800"
            aria-label="Drag task"
          >
            <GripVertical className="h-4 w-4" />
          </button>
        )}
      </div>

      <Link
        to={`/tasks/${task._id}`}
        className="mt-2 block text-sm font-semibold text-slate-900 hover:text-indigo-600 dark:text-slate-100 dark:hover:text-indigo-400"
      >
        {task.title}
      </Link>

      {task.description && (
        <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
          {task.description}
        </p>
      )}

      <div className="mt-3 flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
        <div className="flex items-center gap-3 text-xs">
          {task.dueDate && (
            <span
              className={`inline-flex items-center gap-1 font-medium ${
                overdue
                  ? 'text-rose-600 dark:text-rose-400'
                  : dueSoon
                  ? 'text-amber-600 dark:text-amber-400'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
              title={overdue ? 'Overdue' : 'Due date'}
            >
              {overdue ? (
                <AlertCircle className="h-3.5 w-3.5" />
              ) : (
                <Calendar className="h-3.5 w-3.5" />
              )}
              {formatDate(task.dueDate)}
            </span>
          )}
          {totalSubtasks > 0 && (
            <span className="inline-flex items-center gap-1 text-slate-500 dark:text-slate-400">
              <CheckSquare className="h-3.5 w-3.5" />
              {completedSubtasks}/{totalSubtasks}
            </span>
          )}
        </div>

        {task.assignedTo ? (
          <Avatar user={task.assignedTo} size="xs" />
        ) : (
          <span className="text-[11px] text-slate-400">Unassigned</span>
        )}
      </div>
    </div>
  );
}
