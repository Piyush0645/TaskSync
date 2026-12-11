import { useState } from 'react';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  KeyboardSensor,
  closestCorners,
  useSensor,
  useSensors,
} from '@dnd-kit/core';
import { sortableKeyboardCoordinates } from '@dnd-kit/sortable';
import { KanbanColumn } from './KanbanColumn';
import { KanbanCard } from './KanbanCard';

export const KANBAN_COLUMNS = ['To Do', 'In Progress', 'In Review', 'Completed'];

export function KanbanBoard({ tasks, onMoveTask, onAddTask, canDragTask }) {
  const [activeTask, setActiveTask] = useState(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const handleDragStart = (event) => {
    const found = tasks.find((t) => t._id === event.active.id);
    if (found) setActiveTask(found);
  };

  const handleDragEnd = (event) => {
    const { active, over } = event;
    setActiveTask(null);
    if (!over) return;

    const draggedTask = tasks.find((t) => t._id === active.id);
    if (!draggedTask) return;

    let targetStatus = draggedTask.status;
    let targetPosition = 0;

    const overId = String(over.id);
    if (overId.startsWith('column:')) {
      targetStatus = overId.replace('column:', '');
      const colTasks = tasks.filter(
        (t) => t.status === targetStatus && t._id !== draggedTask._id
      );
      targetPosition = colTasks.length;
    } else {
      const overTask = tasks.find((t) => t._id === overId);
      if (!overTask) return;
      targetStatus = overTask.status;
      const colTasks = tasks
        .filter((t) => t.status === targetStatus && t._id !== draggedTask._id)
        .sort((a, b) => a.position - b.position);
      const idx = colTasks.findIndex((t) => t._id === overTask._id);
      targetPosition = idx >= 0 ? idx : colTasks.length;
    }

    if (draggedTask.status === targetStatus && draggedTask._id === over.id) {
      return;
    }

    onMoveTask(draggedTask, targetStatus, targetPosition);
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCorners}
      onDragStart={handleDragStart}
      onDragEnd={handleDragEnd}
    >
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {KANBAN_COLUMNS.map((status) => {
          const colTasks = tasks
            .filter((t) => t.status === status)
            .sort((a, b) => a.position - b.position);
          return (
            <KanbanColumn
              key={status}
              status={status}
              tasks={colTasks}
              onAddTask={onAddTask}
              canDragTask={canDragTask}
            />
          );
        })}
      </div>

      <DragOverlay>
        {activeTask ? <KanbanCard task={activeTask} canDrag={false} isOverlay /> : null}
      </DragOverlay>
    </DndContext>
  );
}
