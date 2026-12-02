import type { ScheduleTask } from '../types';
import { format, isSameDay, startOfDay, addDays } from 'date-fns';
import { Pencil } from 'lucide-react';

interface ScheduleListProps {
  tasks: ScheduleTask[];
  canEdit?: boolean;
  onTaskClick?: (task: ScheduleTask) => void;
}

export default function ScheduleList({
  tasks,
  canEdit = false,
  onTaskClick,
}: ScheduleListProps) {
  if (tasks.length === 0) return null;

  const minDate = new Date(
    Math.min(...tasks.map((t) => startOfDay(t.start).getTime()))
  );
  const maxDate = new Date(
    Math.max(...tasks.map((t) => startOfDay(t.end).getTime()))
  );

  const days: Date[] = [];
  let current = minDate;
  while (current <= maxDate) {
    days.push(current);
    current = addDays(current, 1);
  }

  const isInteractive = Boolean(canEdit && onTaskClick);

  const renderTaskList = (taskList: ScheduleTask[], trackKey: string) => (
    <ul className="space-y-2 mt-4">
      {taskList.length === 0 && (
        <li className="text-sm text-slate-400 italic py-2">
          Geen instellingen of taken gepland.
        </li>
      )}
      {taskList.map((t) => {
        if (isInteractive) {
          return (
            <li key={`${trackKey}-${t.id}`}>
              <button
                type="button"
                onClick={() => onTaskClick?.(t)}
                className={`group w-full text-left flex items-center gap-4 text-sm px-2.5 py-1.5 -mx-2.5 rounded-md hover:bg-white hover:shadow-sm border border-transparent hover:border-slate-200 transition ${
                  t.isBreak ? 'text-slate-400' : 'text-slate-800'
                }`}
                title="Klik om deze taak te bewerken"
              >
                <span className="font-mono whitespace-nowrap opacity-80">
                  {format(t.start, 'HH:mm')} - {format(t.end, 'HH:mm')}
                </span>
                <div className="flex-1 flex items-center gap-2 min-w-0">
                  <span
                    className={`font-medium truncate ${
                      t.isBreak ? 'font-normal italic' : ''
                    }`}
                  >
                    {t.name}
                  </span>
                  {t.technician === 'Beide' && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600 shrink-0">
                      Beide
                    </span>
                  )}
                </div>
                <Pencil className="w-3.5 h-3.5 text-slate-400 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
              </button>
            </li>
          );
        }

        return (
          <li
            key={`${trackKey}-${t.id}`}
            className={`flex items-start gap-4 text-sm py-1 ${
              t.isBreak ? 'text-slate-400' : 'text-slate-800'
            }`}
          >
            <span className="font-mono whitespace-nowrap opacity-80 pt-0.5">
              {format(t.start, 'HH:mm')} - {format(t.end, 'HH:mm')}
            </span>
            <div className="flex-1 flex items-center gap-2">
              <span
                className={`font-medium ${
                  t.isBreak ? 'font-normal italic' : ''
                }`}
              >
                {t.name}
              </span>
              {t.technician === 'Beide' && (
                <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded bg-slate-200/80 text-slate-600">
                  Beide
                </span>
              )}
            </div>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="space-y-6">
      {days.map((day) => {
        const dayTasks = tasks.filter(
          (t) => isSameDay(t.start, day) || isSameDay(t.end, day)
        );
        if (dayTasks.length === 0) return null;

        const lichtTasks = [...dayTasks]
          .filter((t) => t.technician === 'Licht' || t.technician === 'Beide')
          .sort((a, b) => a.start.getTime() - b.start.getTime());
        const geluidTasks = [...dayTasks]
          .filter((t) => t.technician === 'Geluid' || t.technician === 'Beide')
          .sort((a, b) => a.start.getTime() - b.start.getTime());

        return (
          <div
            key={day.toISOString()}
            className="border rounded-md p-5 bg-slate-50/50 shadow-sm overflow-hidden"
          >
            <h3 className="font-semibold text-lg border-b border-slate-200 pb-3 mb-5 text-slate-800">
              {format(day, 'EEEE dd MMMM yyyy')}
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 md:gap-0 divide-y md:divide-y-0 md:divide-x divide-slate-200">
              <div className="md:pr-8">
                <h4 className="font-medium text-slate-600 flex items-center gap-2">
                  Technicus Licht
                </h4>
                {renderTaskList(lichtTasks, 'licht')}
              </div>
              <div className="pt-6 md:pt-0 md:pl-8">
                <h4 className="font-medium text-slate-600 flex items-center gap-2">
                  Technicus Geluid
                </h4>
                {renderTaskList(geluidTasks, 'geluid')}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
