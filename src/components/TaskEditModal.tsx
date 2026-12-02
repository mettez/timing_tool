import { useEffect, useState, type FormEvent } from 'react';
import { differenceInMinutes, format, parse } from 'date-fns';
import { AlertCircle, Clock, Trash2, X } from 'lucide-react';
import type { ScheduleTask, Technician } from '../types';

interface TaskEditModalProps {
  isOpen: boolean;
  task: ScheduleTask | null; // null = create new custom block
  defaultDate: string; // yyyy-MM-dd
  onClose: () => void;
  onSave: (task: ScheduleTask) => void;
  onDelete?: (taskId: string) => void;
}

const QUICK_SUGGESTIONS = [
  'Laden & lossen',
  'Decoropbouw',
  'Pauze',
  'Technische briefing',
];

const TECHNICIAN_OPTIONS: { value: Technician; label: string }[] = [
  { value: 'Licht', label: 'Licht' },
  { value: 'Geluid', label: 'Geluid' },
  { value: 'Beide', label: 'Beide' },
];

export default function TaskEditModal({
  isOpen,
  task,
  defaultDate,
  onClose,
  onSave,
  onDelete,
}: TaskEditModalProps) {
  const isEditing = Boolean(task);

  const [name, setName] = useState('');
  const [date, setDate] = useState(defaultDate);
  const [startTime, setStartTime] = useState('09:00');
  const [endTime, setEndTime] = useState('10:00');
  const [technician, setTechnician] = useState<Technician>('Beide');
  const [isBreak, setIsBreak] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    if (task) {
      setName(task.name);
      setDate(format(task.start, 'yyyy-MM-dd'));
      setStartTime(format(task.start, 'HH:mm'));
      setEndTime(format(task.end, 'HH:mm'));
      setTechnician(task.technician);
      setIsBreak(Boolean(task.isBreak));
    } else {
      setName('');
      setDate(defaultDate || format(new Date(), 'yyyy-MM-dd'));
      setStartTime('09:00');
      setEndTime('10:00');
      setTechnician('Beide');
      setIsBreak(false);
    }
  }, [isOpen, task, defaultDate]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError('Vul een taaknaam in.');
      return;
    }
    if (!date || !startTime || !endTime) {
      setError('Vul datum, starttijd en eindtijd in.');
      return;
    }

    const startDate = parse(`${date} ${startTime}`, 'yyyy-MM-dd HH:mm', new Date());
    const endDate = parse(`${date} ${endTime}`, 'yyyy-MM-dd HH:mm', new Date());

    if (Number.isNaN(startDate.getTime()) || Number.isNaN(endDate.getTime())) {
      setError('Ongeldige datum of tijd.');
      return;
    }

    const durationMinutes = differenceInMinutes(endDate, startDate);
    if (durationMinutes <= 0) {
      setError('De eindtijd moet later liggen dan de starttijd.');
      return;
    }

    const savedTask: ScheduleTask = {
      id: task?.id ?? `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      name: trimmedName,
      technician,
      start: startDate,
      end: endDate,
      durationMinutes,
      isBreak,
      isFixedEvent: task?.isFixedEvent ?? false,
    };

    onSave(savedTask);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div
        className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center">
              <Clock className="w-4 h-4" />
            </div>
            <h2
              id="task-modal-title"
              className="text-lg font-semibold text-slate-900"
            >
              {isEditing ? 'Taak bewerken' : 'Extra taak toevoegen'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Sluiten"
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 p-3 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div>
            <label
              htmlFor="task-name"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Taaknaam *
            </label>
            <input
              id="task-name"
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Bijv. Laden & lossen, Decoropbouw, Pauze"
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
            {!isEditing && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {QUICK_SUGGESTIONS.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    onClick={() => {
                      setName(suggestion);
                      setIsBreak(suggestion.toLowerCase().includes('pauze'));
                    }}
                    className="text-xs px-2 py-0.5 rounded-full bg-slate-100 hover:bg-blue-50 hover:text-blue-700 text-slate-600 transition-colors"
                  >
                    + {suggestion}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <label
              htmlFor="task-date"
              className="block text-sm font-medium text-slate-700 mb-1"
            >
              Datum *
            </label>
            <input
              id="task-date"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="task-start"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Starttijd *
              </label>
              <input
                id="task-start"
                type="time"
                required
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label
                htmlFor="task-end"
                className="block text-sm font-medium text-slate-700 mb-1"
              >
                Eindtijd *
              </label>
              <input
                id="task-end"
                type="time"
                required
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>

          <div>
            <span className="block text-sm font-medium text-slate-700 mb-1.5">
              Technicus / Spoor *
            </span>
            <div className="grid grid-cols-3 gap-2">
              {TECHNICIAN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setTechnician(opt.value)}
                  className={`py-2 px-3 text-sm font-medium rounded-lg border transition-colors ${
                    technician === opt.value
                      ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer pt-1">
            <input
              type="checkbox"
              checked={isBreak}
              onChange={(e) => setIsBreak(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded"
            />
            <span className="text-sm text-slate-600">Markeren als pauze</span>
          </label>

          <div className="pt-3 border-t border-slate-200 flex items-center justify-between gap-2">
            {isEditing && task && onDelete ? (
              <button
                type="button"
                onClick={() => onDelete(task.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium text-red-700 bg-white hover:bg-red-50 border border-red-200 rounded-lg transition-colors"
              >
                <Trash2 className="w-4 h-4" />
                Verwijderen
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
              >
                Annuleren
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg shadow-sm transition-colors"
              >
                {isEditing ? 'Opslaan' : 'Toevoegen'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
