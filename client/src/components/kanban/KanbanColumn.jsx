import { useDroppable } from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Plus } from 'lucide-react';
import { KanbanCard } from './KanbanCard';

const COLUMN_ACCENTS = {
  'To Do': 'bg-slate-400',
  'In Progress': 'bg-indigo-500',
  'In Review': 'bg-amber-500',
  Completed: 'bg-emerald-500',
};

export function KanbanColumn({ status, tasks, onAddTask, canDragTask }) {
  const { setNodeRef, isOver } = useDroppable({
    id: `column:${status}`,
    data: { type: 'column', status },
  });

  return (
    <div
      className={`flex min-h-[480px] flex-col rounded-2xl border p-3 transition-colors ${
        isOver
          ? 'border-indigo-400 bg-indigo-50/50 dark:border-indigo-700 dark:bg-indigo-950/30'
          : 'border-slate-200 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/60'
      }`}
    >
      <div className="mb-3 flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <span className={`h-2.5 w-2.5 rounded-full ${COLUMN_ACCENTS[status]}`} />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-100">
            {status}
          </h3>
          <span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold text-slate-600 shadow-sm dark:bg-slate-800 dark:text-slate-300">
            {tasks.length}
          </span>
        </div>
        <button
          onClick={() => onAddTask(status)}
          className="rounded-lg p-1 text-slate-500 hover:bg-white hover:text-indigo-600 dark:text-slate-400 dark:hover:bg-slate-800"
          title={`Add task to ${status}`}
        >
          <Plus className="h-4 w-4" />
        </button>
      </div>

      <div ref={setNodeRef} className="flex flex-1 flex-col gap-2.5">
        <SortableContext items={tasks.map((t) => t._id)} strategy={verticalListSortingStrategy}>
          {tasks.length === 0 ? (
            <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-slate-300/70 p-6 text-center text-xs text-slate-400 dark:border-slate-700">
              Drop tasks here
            </div>
          ) : (
            tasks.map((task) => (
              <KanbanCard key={task._id} task={task} canDrag={canDragTask(task)} />
            ))
          )}
        </SortableContext>
      </div>
    </div>
  );
}
