import type { ScheduleTask } from '../types';
import { format, isSameDay, startOfDay, addDays } from 'date-fns';

interface GanttChartProps {
  tasks: ScheduleTask[];
  canEdit?: boolean;
  onTaskClick?: (task: ScheduleTask) => void;
}

export default function GanttChart({
  tasks,
  canEdit = false,
  onTaskClick,
}: GanttChartProps) {
  if (tasks.length === 0) return null;

  // Group by distinct days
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

  const colorMap: Record<string, string> = {
    'Basisopbouw Licht': 'bg-yellow-400 text-yellow-900',
    'Opbouw Podium': 'bg-orange-400 text-orange-900',
    'Basisopbouw Audio': 'bg-blue-400 text-blue-900',
    'Programmeren Licht': 'bg-amber-300 text-amber-900',
    'Audiomixer Programmatie': 'bg-cyan-300 text-cyan-900',
    Soundcheck: 'bg-indigo-400 text-indigo-900',
    'On-stage repetitie': 'bg-purple-400 text-purple-900',
    Voorstelling: 'bg-emerald-500 text-white font-bold',
    'Generale Repetitie': 'bg-teal-500 text-white font-bold',
    'Pauze (Middag)': 'bg-gray-200 text-gray-700 repeating-linear-gradient',
    'Pauze (Avond)': 'bg-gray-200 text-gray-700 repeating-linear-gradient',
    'Einde Werkdag': 'bg-gray-800 text-white',
  };

  const isInteractive = Boolean(canEdit && onTaskClick);

  return (
    <div className="space-y-8 overflow-x-auto pb-4">
      {days.map((day) => {
        const dayTasks = tasks.filter(
          (t) => isSameDay(t.start, day) || isSameDay(t.end, day)
        );
        if (dayTasks.length === 0) return null;

        const lichtTasks = dayTasks.filter(
          (t) => t.technician === 'Licht' || t.technician === 'Beide'
        );
        const geluidTasks = dayTasks.filter(
          (t) => t.technician === 'Geluid' || t.technician === 'Beide'
        );

        // Simple timeline representation (08:00 to 24:00 = 16 hours = 960 mins)
        const dayStart = new Date(day);
        dayStart.setHours(8, 0, 0, 0);
        const totalDayMins = 16 * 60; // 960

        const renderTasks = (techTasks: ScheduleTask[], trackKey: string) => {
          return techTasks.map((t) => {
            const startMins = Math.max(
              0,
              (t.start.getTime() - dayStart.getTime()) / 60000
            );
            const duration = Math.min(totalDayMins - startMins, t.durationMinutes);
            const leftPerc = (startMins / totalDayMins) * 100;
            const widthPerc = Math.max(0.8, (duration / totalDayMins) * 100);
            const baseColor = t.isBreak
              ? 'bg-gray-200 text-gray-700'
              : colorMap[t.name] || 'bg-slate-300 text-slate-800';

            const tooltip = `${t.name} (${format(t.start, 'HH:mm')} - ${format(
              t.end,
              'HH:mm'
            )})${isInteractive ? ' — Klik om te bewerken' : ''}`;

            if (isInteractive) {
              return (
                <button
                  key={`${trackKey}-${t.id}`}
                  type="button"
                  onClick={() => onTaskClick?.(t)}
                  className={`absolute h-10 rounded-sm shadow-sm flex items-center px-2 overflow-hidden text-xs truncate border border-black/10 text-left cursor-pointer hover:ring-2 hover:ring-blue-600 hover:z-20 hover:brightness-95 transition ${baseColor} ${
                    t.isBreak ? 'opacity-65' : ''
                  }`}
                  style={{
                    left: `${leftPerc}%`,
                    width: `${widthPerc}%`,
                    top: '4px',
                  }}
                  title={tooltip}
                >
                  {widthPerc > 5 && t.name}
                </button>
              );
            }

            return (
              <div
                key={`${trackKey}-${t.id}`}
                className={`absolute h-10 rounded-sm shadow-sm flex items-center px-2 overflow-hidden text-xs truncate border border-black/10 ${baseColor} ${
                  t.isBreak ? 'opacity-60' : ''
                }`}
                style={{
                  left: `${leftPerc}%`,
                  width: `${widthPerc}%`,
                  top: '4px',
                }}
                title={tooltip}
              >
                {widthPerc > 5 && t.name}
              </div>
            );
          });
        };

        return (
          <div
            key={day.toISOString()}
            className="border rounded-md p-4 bg-white min-w-[800px]"
          >
            <h3 className="font-medium text-lg mb-4">
              {format(day, 'EEEE dd MMMM yyyy')}
            </h3>

            {/* Timeline grid */}
            <div className="relative">
              <div className="flex text-xs text-gray-400 mb-2 border-b pb-2">
                <div className="w-24 shrink-0"></div>
                <div className="flex-1 flex">
                  {Array.from({ length: 16 }).map((_, i) => (
                    <div
                      key={i}
                      className="flex-1 border-l pl-1 border-gray-200 relative"
                    >
                      <span>{String(i + 8).padStart(2, '0')}:00</span>
                      {i === 15 && (
                        <span className="absolute right-1 top-0">24:00</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {/* Tracks */}
              <div className="space-y-2">
                <div className="relative h-12 bg-gray-50 rounded border border-gray-100 flex">
                  <span className="w-24 shrink-0 font-medium text-sm flex items-center px-2 bg-white z-10 border-r shadow-[10px_0_15px_-3px_rgba(0,0,0,0.05)]">
                    Technicus Licht
                  </span>
                  <div className="flex-1 relative">
                    {renderTasks(lichtTasks, 'licht')}
                  </div>
                </div>
                <div className="relative h-12 bg-gray-50 rounded border border-gray-100 flex">
                  <span className="w-24 shrink-0 font-medium text-sm flex items-center px-2 bg-white z-10 border-r shadow-[10px_0_15px_-3px_rgba(0,0,0,0.05)]">
                    Technicus Geluid
                  </span>
                  <div className="flex-1 relative">
                    {renderTasks(geluidTasks, 'geluid')}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
