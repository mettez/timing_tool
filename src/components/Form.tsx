import { useRef, useState } from 'react';
import { Loader2, Save } from 'lucide-react';
import type { ShowTiming, ProductionParams } from '../types';

interface FormProps {
  initialData?: ProductionParams;
  projectTitle: string;
  onProjectTitleChange: (title: string) => void;
  onSubmit: (params: ProductionParams) => void;
  onSave?: (params: ProductionParams) => Promise<void> | void;
  saving?: boolean;
  readOnly?: boolean;
  onViewSchedule?: () => void;
}

export default function Form({
  initialData,
  projectTitle,
  onProjectTitleChange,
  onSubmit,
  onSave,
  saving = false,
  readOnly = false,
  onViewSchedule,
}: FormProps) {
  const titleInputRef = useRef<HTMLInputElement>(null);
  const [titleError, setTitleError] = useState<string | null>(null);
  const [isMusical, setIsMusical] = useState<boolean>(initialData?.isMusical || false);
  const [showCount, setShowCount] = useState<number>(initialData?.showCount || 1);
  const [shows, setShows] = useState<ShowTiming[]>(
    initialData?.shows || [{ id: '1', date: '', startTime: '20:00', endTime: '22:30' }]
  );
  const [scenesCount, setScenesCount] = useState<number>(initialData?.scenesCount || 0);
  const [musicalScenesCount, setMusicalScenesCount] = useState<number>(initialData?.musicalScenesCount || 0);
  const [micsCount, setMicsCount] = useState<number>(initialData?.micsCount || 0);
  const [hasDressRehearsal, setHasDressRehearsal] = useState<boolean>(initialData?.hasDressRehearsal || false);
  const [dressRehearsalDate, setDressRehearsalDate] = useState<string>(initialData?.dressRehearsalDate || '');
  const [dressRehearsalStartTime, setDressRehearsalStartTime] = useState<string>(initialData?.dressRehearsalStartTime || '20:00');
  const [dressRehearsalEndTime, setDressRehearsalEndTime] = useState<string>(initialData?.dressRehearsalEndTime || '22:30');
  const [hasExtraRehearsal, setHasExtraRehearsal] = useState<boolean>(initialData?.hasExtraRehearsal || false);
  const [extraRehearsalName, setExtraRehearsalName] = useState<string>(initialData?.extraRehearsalName || 'Montage repetitie');
  const [extraRehearsalDate, setExtraRehearsalDate] = useState<string>(initialData?.extraRehearsalDate || '');
  const [extraRehearsalStartTime, setExtraRehearsalStartTime] = useState<string>(initialData?.extraRehearsalStartTime || '14:00');
  const [extraRehearsalEndTime, setExtraRehearsalEndTime] = useState<string>(initialData?.extraRehearsalEndTime || '17:00');
  const [hasFixedSoundcheck, setHasFixedSoundcheck] = useState<boolean>(initialData?.hasFixedSoundcheck || false);
  const [soundcheckDate, setSoundcheckDate] = useState<string>(initialData?.soundcheckDate || '');
  const [soundcheckStartTime, setSoundcheckStartTime] = useState<string>(initialData?.soundcheckStartTime || '15:00');
  const [soundcheckEndTime, setSoundcheckEndTime] = useState<string>(initialData?.soundcheckEndTime || '16:00');
  const [stageSize, setStageSize] = useState<number>(initialData?.stageSize || 0);

  const handleShowCountChange = (count: number) => {
    setShowCount(count);
    const newShows = [...shows];
    while (newShows.length < count) {
      newShows.push({ id: Math.random().toString(), date: '', startTime: '20:00', endTime: '22:30' });
    }
    setShows(newShows.slice(0, count));
  };

  const updateShow = (index: number, field: keyof ShowTiming, value: string) => {
    const newShows = [...shows];
    newShows[index] = { ...newShows[index], [field]: value };
    setShows(newShows);
  };

  const getCurrentParams = (): ProductionParams => ({
    isMusical,
    showCount,
    shows,
    scenesCount,
    musicalScenesCount,
    micsCount,
    hasDressRehearsal,
    dressRehearsalDate,
    dressRehearsalStartTime,
    dressRehearsalEndTime,
    hasExtraRehearsal,
    extraRehearsalName,
    extraRehearsalDate,
    extraRehearsalStartTime,
    extraRehearsalEndTime,
    hasFixedSoundcheck,
    soundcheckDate,
    soundcheckStartTime,
    soundcheckEndTime,
    stageSize
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (readOnly) return;
    if (!projectTitle.trim()) {
      setTitleError('Vul een naam voor de productie of het project in.');
      titleInputRef.current?.focus();
      return;
    }
    setTitleError(null);
    onSubmit(getCurrentParams());
  };

  const handleSaveClick = () => {
    if (readOnly || !onSave) return;
    if (!projectTitle.trim()) {
      setTitleError('Vul een naam voor de productie of het project in om op te slaan.');
      titleInputRef.current?.focus();
      return;
    }
    setTitleError(null);
    onSave(getCurrentParams());
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-8 bg-card text-card-foreground p-6 rounded-lg shadow-sm border">
      <fieldset disabled={readOnly} className="space-y-8 border-0 p-0 m-0 min-w-0">
      <div className="space-y-2">
        <label htmlFor="project-title" className="block text-sm font-semibold text-slate-800">
          Naam van de productie / project *
        </label>
        <input
          ref={titleInputRef}
          id="project-title"
          type="text"
          required
          value={projectTitle}
          onChange={(e) => {
            onProjectTitleChange(e.target.value);
            if (titleError && e.target.value.trim()) {
              setTitleError(null);
            }
          }}
          placeholder="Bijv. Lenteconcert 2026 of Musical De Storm"
          className={`w-full px-3 py-2 border rounded-md bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
            titleError ? 'border-red-400' : 'border-slate-300'
          }`}
        />
        {titleError && (
          <p className="text-xs text-red-600 font-medium">{titleError}</p>
        )}
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold border-b pb-2">1. Type Productie</h2>
        <div className="flex flex-col gap-1">
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={isMusical}
              onChange={(e) => setIsMusical(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded"
            />
            <span className="font-medium text-slate-800">Musical</span>
          </label>
          <p className="text-sm text-slate-500 italic pl-6">
            Hiermee krijg je de mogelijkheid om extra scènes en microfoons toe te voegen aan het schema.
          </p>
          
          {isMusical && (
            <div className="flex flex-wrap gap-4 mt-3 pl-6 pt-2 border-l-2 border-blue-100 ml-2">
               <div>
                 <label className="block text-sm font-medium text-slate-700 mb-1">Aantal scènes (Musical)</label>
                 <input
                   type="number"
                   min="0"
                   value={musicalScenesCount}
                   onChange={(e) => setMusicalScenesCount(parseInt(e.target.value) || 0)}
                   className="w-32 px-3 py-2 border border-slate-200 rounded-md bg-white shadow-sm"
                 />
               </div>
               <div>
                 <label className="block text-sm font-medium text-slate-700 mb-1">Aantal microfoons/headsets</label>
                 <input
                   type="number"
                   min="0"
                   value={micsCount}
                   onChange={(e) => setMicsCount(parseInt(e.target.value) || 0)}
                   className="w-32 px-3 py-2 border border-slate-200 rounded-md bg-white shadow-sm"
                 />
               </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold border-b pb-2">2. Showplanning</h2>
        <div>
          <label className="block text-sm font-medium mb-1">Aantal Voorstellingen</label>
          <input
            type="number"
            min="1"
            value={showCount}
            onChange={(e) => handleShowCountChange(parseInt(e.target.value) || 1)}
            className="w-full sm:w-32 px-3 py-2 border rounded-md"
            required
          />
        </div>

        <div className="space-y-3">
          {shows.map((show, idx) => (
            <div key={show.id} className="flex flex-wrap items-end gap-3 p-3 bg-muted/50 rounded-md">
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Datum</label>
                <input
                  type="date"
                  value={show.date}
                  onChange={(e) => updateShow(idx, 'date', e.target.value)}
                  className="px-3 py-2 border rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Startuur</label>
                <input
                  type="time"
                  value={show.startTime}
                  onChange={(e) => updateShow(idx, 'startTime', e.target.value)}
                  className="px-3 py-2 border rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Einduur</label>
                <input
                  type="time"
                  value={show.endTime}
                  onChange={(e) => updateShow(idx, 'endTime', e.target.value)}
                  className="px-3 py-2 border rounded-md"
                  required
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold border-b pb-2">3. Repetities</h2>
        
        <div className="space-y-6">
          <div className="space-y-2">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasDressRehearsal}
                onChange={(e) => setHasDressRehearsal(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <span>Generale repetitie (doorloop met techniek)</span>
            </label>
            
            {hasDressRehearsal && (
              <div className="flex flex-wrap items-end gap-3 p-3 bg-muted/50 rounded-md mt-2">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Datum</label>
                  <input
                    type="date"
                    value={dressRehearsalDate}
                    onChange={(e) => setDressRehearsalDate(e.target.value)}
                    className="px-3 py-2 border rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Startuur</label>
                  <input
                    type="time"
                    value={dressRehearsalStartTime}
                    onChange={(e) => setDressRehearsalStartTime(e.target.value)}
                    className="px-3 py-2 border rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Einduur</label>
                  <input
                    type="time"
                    value={dressRehearsalEndTime}
                    onChange={(e) => setDressRehearsalEndTime(e.target.value)}
                    className="px-3 py-2 border rounded-md"
                    required
                  />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-2 border-t pt-4 border-slate-100">
            <label className="flex items-center space-x-2 cursor-pointer">
              <input
                type="checkbox"
                checked={hasExtraRehearsal}
                onChange={(e) => setHasExtraRehearsal(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded"
              />
              <span>Extra repetitie inplannen?</span>
            </label>
            
            {hasExtraRehearsal && (
              <div className="flex flex-wrap items-end gap-3 p-3 bg-muted/50 rounded-md mt-2">
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Naam repetitie</label>
                  <input
                    type="text"
                    value={extraRehearsalName}
                    onChange={(e) => setExtraRehearsalName(e.target.value)}
                    className="w-40 px-3 py-2 border rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Datum</label>
                  <input
                    type="date"
                    value={extraRehearsalDate}
                    onChange={(e) => setExtraRehearsalDate(e.target.value)}
                    className="px-3 py-2 border rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Startuur</label>
                  <input
                    type="time"
                    value={extraRehearsalStartTime}
                    onChange={(e) => setExtraRehearsalStartTime(e.target.value)}
                    className="px-3 py-2 border rounded-md"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs text-muted-foreground mb-1">Einduur</label>
                  <input
                    type="time"
                    value={extraRehearsalEndTime}
                    onChange={(e) => setExtraRehearsalEndTime(e.target.value)}
                    className="px-3 py-2 border rounded-md"
                    required
                  />
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold border-b pb-2">4. Vaste Soundcheck</h2>
        <div className="space-y-2">
          <label className="flex items-center space-x-2 cursor-pointer">
            <input
              type="checkbox"
              checked={hasFixedSoundcheck}
              onChange={(e) => setHasFixedSoundcheck(e.target.checked)}
              className="w-4 h-4 text-blue-600 rounded"
            />
            <span>Zelf een soundcheck inplannen? (Anders sluit deze automatisch aan na licht)</span>
          </label>
          
          {hasFixedSoundcheck && (
            <div className="flex flex-wrap items-end gap-3 p-3 bg-muted/50 rounded-md mt-2">
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Datum</label>
                <input
                  type="date"
                  value={soundcheckDate}
                  onChange={(e) => setSoundcheckDate(e.target.value)}
                  className="px-3 py-2 border rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Startuur</label>
                <input
                  type="time"
                  value={soundcheckStartTime}
                  onChange={(e) => setSoundcheckStartTime(e.target.value)}
                  className="px-3 py-2 border rounded-md"
                  required
                />
              </div>
              <div>
                <label className="block text-xs text-muted-foreground mb-1">Einduur</label>
                <input
                  type="time"
                  value={soundcheckEndTime}
                  onChange={(e) => setSoundcheckEndTime(e.target.value)}
                  className="px-3 py-2 border rounded-md"
                  required
                />
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold border-b pb-2">5. Technische Details</h2>
        
        <div className="flex flex-wrap gap-4 mb-4">
          <div className="w-full">
            <label className="block text-sm font-medium mb-1">Uit hoeveel nummers bestaat de voorstelling?</label>
            <input
              type="number"
              min="0"
              value={scenesCount}
              onChange={(e) => setScenesCount(parseInt(e.target.value) || 0)}
              className="w-32 px-3 py-2 border rounded-md"
            />
          </div>
        </div>
      </div>

      <div className="space-y-4">
        <h2 className="text-xl font-semibold border-b pb-2">6. Podium</h2>
        
        <div className="flex flex-col gap-1">
          <label className="block text-sm font-medium mb-1">Hoeveel vierkante meter (m²) beslaat het op te bouwen podium/decor?</label>
          <div className="flex items-center gap-2 mt-1">
            <input
              type="number"
              min="0"
              value={stageSize}
              onChange={(e) => setStageSize(parseInt(e.target.value) || 0)}
              className="w-32 px-3 py-2 border rounded-md"
            />
            <span className="text-slate-500 font-medium">m²</span>
          </div>
        </div>
      </div>

      </fieldset>

      {readOnly ? (
        onViewSchedule && (
          <button
            type="button"
            onClick={onViewSchedule}
            className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 text-white font-medium rounded-md transition-colors"
          >
            Bekijk Planning
          </button>
        )
      ) : (
        <div className="flex flex-col sm:flex-row gap-3">
          {onSave && (
            <button
              type="button"
              disabled={saving}
              onClick={handleSaveClick}
              className="sm:flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 bg-white text-blue-700 font-medium rounded-md border border-blue-300 hover:bg-blue-50 disabled:opacity-50 transition-colors"
            >
              {saving ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Save className="w-4 h-4" />
              )}
              {saving ? 'Opslaan...' : 'Project Opslaan'}
            </button>
          )}
          <button
            type="submit"
            className="sm:flex-1 py-3 px-4 bg-primary text-primary-foreground font-medium rounded-md hover:bg-primary/90 transition-colors"
          >
            Genereer Planning
          </button>
        </div>
      )}
    </form>
  );
}
