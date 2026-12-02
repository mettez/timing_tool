import { useEffect, useRef, useState } from 'react';
import { format } from 'date-fns';
import Form from './components/Form';
import GanttChart from './components/GanttChart';
import ScheduleList from './components/ScheduleList';
import AuthScreen from './components/AuthScreen';
import AppHeader from './components/AppHeader';
import UserManagementModal from './components/UserManagementModal';
import ProjectDashboard from './components/ProjectDashboard';
import TaskEditModal from './components/TaskEditModal';
import { useAuth } from './contexts/useAuth';
import { generateSchedule } from './utils/scheduler';
import { exportSchedulePdf } from './utils/pdfExport';
import {
  createProject,
  getFirstShowDate,
  updateProject,
  updateProjectStatus,
  updateProjectTechnicianNotes,
} from './services/projectsService';
import { getFirebaseErrorMessage } from './utils/firebaseErrors';
import type {
  ProductionParams,
  Project,
  ProjectStatus,
  ScheduleTask,
} from './types';
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  ClipboardList,
  FileDown,
  Loader2,
  Lock,
  Plus,
  Save,
  Unlock,
} from 'lucide-react';

type WorkspaceView = 'dashboard' | 'form' | 'schedule';

function App() {
  const { user, profile, loading, isAdmin, profileError } = useAuth();
  const [isUserManagementOpen, setIsUserManagementOpen] = useState(false);

  const [view, setView] = useState<WorkspaceView>('dashboard');
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [activeProjectStatus, setActiveProjectStatus] =
    useState<ProjectStatus>('concept');
  const [activeProjectOwner, setActiveProjectOwner] = useState<{
    userName: string;
    userEmail: string;
    organization: string;
  } | null>(null);
  const [projectTitle, setProjectTitle] = useState('');
  const [params, setParams] = useState<ProductionParams | null>(null);
  const [tasks, setTasks] = useState<ScheduleTask[]>([]);
  const [hasManualEdits, setHasManualEdits] = useState(false);
  const [technicianNotes, setTechnicianNotes] = useState('');
  const [formSessionKey, setFormSessionKey] = useState(0);

  // Task edit / add modal state
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editingTask, setEditingTask] = useState<ScheduleTask | null>(null);

  // Recalculate confirmation modal when manual edits exist
  const [pendingRecalcParams, setPendingRecalcParams] =
    useState<ProductionParams | null>(null);

  const [saving, setSaving] = useState(false);
  const [togglingStatus, setTogglingStatus] = useState(false);
  const [savingNotes, setSavingNotes] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const isLockedForCurrentUser =
    !isAdmin && activeProjectStatus === 'goedgekeurd';
  const canEditCurrentProject = isAdmin || activeProjectStatus !== 'goedgekeurd';

  const showToast = (message: string) => {
    setToastMessage(message);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 3500);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!isAdmin && isUserManagementOpen) {
      setIsUserManagementOpen(false);
    }
  }, [isAdmin, isUserManagementOpen]);

  // Reset workspace state when switching or signing out of an account
  useEffect(() => {
    setView('dashboard');
    setActiveProjectId(null);
    setActiveProjectStatus('concept');
    setActiveProjectOwner(null);
    setProjectTitle('');
    setParams(null);
    setTasks([]);
    setHasManualEdits(false);
    setTechnicianNotes('');
    setPendingRecalcParams(null);
    setTaskModalOpen(false);
    setEditingTask(null);
    setSaveError(null);
  }, [user?.uid]);

  const handleNewProject = () => {
    setActiveProjectId(null);
    setActiveProjectStatus('concept');
    setActiveProjectOwner(null);
    setProjectTitle('');
    setParams(null);
    setTasks([]);
    setHasManualEdits(false);
    setTechnicianNotes('');
    setPendingRecalcParams(null);
    setSaveError(null);
    setFormSessionKey((prev) => prev + 1);
    setView('form');
  };

  const handleOpenProject = (project: Project) => {
    setActiveProjectId(project.id);
    setActiveProjectStatus(project.status);
    setActiveProjectOwner({
      userName: project.userName,
      userEmail: project.userEmail,
      organization: project.organization,
    });
    setProjectTitle(project.title);
    setParams(project.formData);
    setTasks(project.scheduleData);
    setHasManualEdits(project.hasManualEdits);
    setTechnicianNotes(project.technicianNotes);
    setPendingRecalcParams(null);
    setSaveError(null);
    setFormSessionKey((prev) => prev + 1);
    setView(project.scheduleData.length > 0 ? 'schedule' : 'form');
  };

  const handleBackToDashboard = () => {
    setSaveError(null);
    setPendingRecalcParams(null);
    setView('dashboard');
  };

  const executeScheduleGeneration = (newParams: ProductionParams) => {
    setParams(newParams);
    const generatedTasks = generateSchedule(newParams);
    setTasks(generatedTasks);
    setHasManualEdits(false);
    setPendingRecalcParams(null);
    setSaveError(null);
    setView('schedule');
  };

  const handleGenerate = (newParams: ProductionParams) => {
    if (hasManualEdits && tasks.length > 0) {
      setPendingRecalcParams(newParams);
      return;
    }
    executeScheduleGeneration(newParams);
  };

  const handleOpenAddTask = () => {
    if (!canEditCurrentProject) return;
    setEditingTask(null);
    setTaskModalOpen(true);
  };

  const handleOpenEditTask = (task: ScheduleTask) => {
    if (!canEditCurrentProject) return;
    setEditingTask(task);
    setTaskModalOpen(true);
  };

  const handleSaveTaskBlock = (savedTask: ScheduleTask) => {
    setTasks((prev) => {
      const exists = prev.some((t) => t.id === savedTask.id);
      const updated = exists
        ? prev.map((t) => (t.id === savedTask.id ? savedTask : t))
        : [...prev, savedTask];
      return updated.sort((a, b) => a.start.getTime() - b.start.getTime());
    });
    setHasManualEdits(true);
    setTaskModalOpen(false);
    setEditingTask(null);
  };

  const handleDeleteTaskBlock = (taskId: string) => {
    setTasks((prev) => prev.filter((t) => t.id !== taskId));
    setHasManualEdits(true);
    setTaskModalOpen(false);
    setEditingTask(null);
  };

  const getDefaultTaskDate = (): string => {
    if (tasks.length > 0) {
      const earliest = new Date(
        Math.min(...tasks.map((t) => t.start.getTime()))
      );
      return format(earliest, 'yyyy-MM-dd');
    }
    if (params) {
      const firstShow = getFirstShowDate(params);
      if (firstShow) return firstShow;
    }
    return format(new Date(), 'yyyy-MM-dd');
  };

  const handleSaveProject = async (formParams?: ProductionParams) => {
    if (!user || !canEditCurrentProject) return;
    const effectiveParams = formParams ?? params;

    if (!projectTitle.trim()) {
      setSaveError('Vul een naam voor de productie of het project in.');
      return;
    }
    if (!effectiveParams) {
      setSaveError('Geen formuliergegevens beschikbaar om op te slaan.');
      return;
    }

    let scheduleToSave = tasks;
    let manualEditsToSave = hasManualEdits;
    if (formParams) {
      setParams(formParams);
      if (!hasManualEdits) {
        const hasValidShow = formParams.shows.some((s) =>
          Boolean(s.date && s.startTime && s.endTime)
        );
        scheduleToSave = hasValidShow ? generateSchedule(formParams) : [];
        setTasks(scheduleToSave);
        manualEditsToSave = false;
      }
    }

    setSaving(true);
    setSaveError(null);
    try {
      if (activeProjectId) {
        await updateProject({
          projectId: activeProjectId,
          title: projectTitle,
          formData: effectiveParams,
          scheduleData: scheduleToSave,
          hasManualEdits: manualEditsToSave,
          ...(isAdmin
            ? {
                status: activeProjectStatus,
                technicianNotes,
              }
            : {}),
        });
      } else {
        const newId = await createProject({
          title: projectTitle,
          userId: user.uid,
          userEmail: profile?.email || user.email || '',
          userName: profile?.name || user.displayName || '',
          organization: profile?.organization || '',
          status: isAdmin ? activeProjectStatus : 'concept',
          formData: effectiveParams,
          scheduleData: scheduleToSave,
          hasManualEdits: manualEditsToSave,
          technicianNotes: isAdmin ? technicianNotes : '',
        });
        setActiveProjectId(newId);
      }
      showToast('Project succesvol opgeslagen');
    } catch (err) {
      console.error('Fout bij opslaan project:', err);
      setSaveError(getFirebaseErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleProjectStatus = async () => {
    if (!isAdmin || !user) return;
    const nextStatus: ProjectStatus =
      activeProjectStatus === 'goedgekeurd' ? 'concept' : 'goedgekeurd';

    setTogglingStatus(true);
    setSaveError(null);
    try {
      if (activeProjectId) {
        if (params && projectTitle.trim()) {
          await updateProject({
            projectId: activeProjectId,
            title: projectTitle,
            formData: params,
            scheduleData: tasks,
            hasManualEdits,
            status: nextStatus,
            technicianNotes,
          });
        } else {
          await updateProjectStatus(activeProjectId, nextStatus);
        }
      } else {
        if (!projectTitle.trim() || !params) {
          setSaveError(
            'Sla het project eerst op met een projectnaam voordat je het goedkeurt.'
          );
          return;
        }
        const newId = await createProject({
          title: projectTitle,
          userId: user.uid,
          userEmail: profile?.email || user.email || '',
          userName: profile?.name || user.displayName || '',
          organization: profile?.organization || '',
          status: nextStatus,
          formData: params,
          scheduleData: tasks,
          hasManualEdits,
          technicianNotes,
        });
        setActiveProjectId(newId);
      }

      setActiveProjectStatus(nextStatus);
      showToast(
        nextStatus === 'goedgekeurd'
          ? 'Project goedgekeurd en vergrendeld'
          : 'Vergrendeling opgeheven (terug naar Concept)'
      );
    } catch (err) {
      console.error('Fout bij wijzigen projectstatus:', err);
      setSaveError(getFirebaseErrorMessage(err));
    } finally {
      setTogglingStatus(false);
    }
  };

  const handleSaveTechnicianNotesOnly = async () => {
    if (!isAdmin || !activeProjectId) return;
    setSavingNotes(true);
    setSaveError(null);
    try {
      await updateProjectTechnicianNotes(activeProjectId, technicianNotes);
      showToast('Opmerkingen technische ploeg opgeslagen');
    } catch (err) {
      console.error('Fout bij opslaan opmerkingen:', err);
      setSaveError(getFirebaseErrorMessage(err));
    } finally {
      setSavingNotes(false);
    }
  };

  const handleProjectDeleted = (deletedId: string) => {
    if (activeProjectId === deletedId) {
      setActiveProjectId(null);
    }
    showToast('Project verwijderd');
  };

  const handleExportPdf = async () => {
    if (!params) {
      setSaveError('Geen productiegegevens beschikbaar om te exporteren.');
      return;
    }

    setExportingPdf(true);
    setSaveError(null);
    try {
      await exportSchedulePdf({
        title: projectTitle.trim() || 'Technische Planning',
        status: activeProjectStatus,
        userName:
          activeProjectOwner?.userName ||
          profile?.name ||
          user?.displayName ||
          '',
        userEmail:
          activeProjectOwner?.userEmail ||
          profile?.email ||
          user?.email ||
          '',
        organization:
          activeProjectOwner?.organization ?? profile?.organization ?? '',
        formData: params,
        tasks,
        technicianNotes,
      });
      showToast('PDF succesvol geëxporteerd');
    } catch (err) {
      console.error('Fout bij exporteren PDF:', err);
      setSaveError(
        'Kon de PDF niet genereren. Probeer het opnieuw.'
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const renderAdminStatusBar = () => {
    if (!isAdmin) return null;

    return (
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Status:
          </span>
          <span
            className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
              activeProjectStatus === 'goedgekeurd'
                ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                : 'bg-amber-50 text-amber-800 border-amber-200'
            }`}
          >
            {activeProjectStatus === 'goedgekeurd' ? (
              <>
                <Lock className="w-3 h-3" />
                Goedgekeurd (Vergrendeld voor huurder)
              </>
            ) : (
              'Concept (Bewerkbaar)'
            )}
          </span>
        </div>

        <button
          type="button"
          disabled={togglingStatus}
          onClick={handleToggleProjectStatus}
          className={`inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg border shadow-sm transition-colors disabled:opacity-50 ${
            activeProjectStatus === 'goedgekeurd'
              ? 'bg-amber-50 hover:bg-amber-100 text-amber-900 border-amber-300'
              : 'bg-emerald-600 hover:bg-emerald-700 text-white border-emerald-600'
          }`}
        >
          {togglingStatus ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : activeProjectStatus === 'goedgekeurd' ? (
            <Unlock className="w-4 h-4" />
          ) : (
            <Lock className="w-4 h-4" />
          )}
          {activeProjectStatus === 'goedgekeurd'
            ? 'Vergrendeling opheffen (Terug naar Concept)'
            : 'Goedkeuren & Vergrendelen'}
        </button>
      </div>
    );
  };

  const renderRenterLockBanner = () => {
    if (!isLockedForCurrentUser) return null;

    return (
      <div
        role="status"
        className="flex items-start gap-3 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900"
      >
        <Lock className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
        <p className="text-sm font-medium leading-relaxed">
          Dit tijdschema is goedgekeurd door de technische ploeg van CC De Werft
          en is vergrendeld. Neem contact op met de technici voor wijzigingen.
        </p>
      </div>
    );
  };

  const renderTechnicianNotesSection = () => (
    <div className="pt-8 border-t border-slate-100 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label
          htmlFor="technician-notes"
          className="flex items-center gap-2 text-base font-medium text-slate-700"
        >
          <ClipboardList className="w-4 h-4 text-blue-600" />
          Opmerkingen technische ploeg
        </label>
        {isAdmin && activeProjectId && (
          <button
            type="button"
            disabled={savingNotes}
            onClick={handleSaveTechnicianNotesOnly}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors disabled:opacity-50"
          >
            {savingNotes ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            Opmerkingen opslaan
          </button>
        )}
      </div>

      {isAdmin ? (
        <textarea
          id="technician-notes"
          rows={4}
          value={technicianNotes}
          onChange={(e) => setTechnicianNotes(e.target.value)}
          placeholder="Noteer hier specifieke technische afspraken, benodigdheden of aandachtspunten voor deze productie (worden mee opgenomen in de PDF-export)..."
          className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
        />
      ) : (
        <div className="p-4 rounded-lg bg-slate-50 border border-slate-200 text-sm text-slate-700">
          {technicianNotes.trim() ? (
            <p className="whitespace-pre-wrap leading-relaxed">
              {technicianNotes}
            </p>
          ) : (
            <p className="text-slate-400 italic">
              Er zijn nog geen opmerkingen van de technische ploeg toegevoegd.
            </p>
          )}
        </div>
      )}
    </div>
  );

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex flex-col items-center justify-center gap-3 text-slate-600">
        <Loader2 className="w-7 h-7 animate-spin text-blue-600" />
        <p className="text-sm font-medium">Accountgegevens laden...</p>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      <AppHeader
        onOpenUserManagement={() => setIsUserManagementOpen(true)}
        onNavigateHome={handleBackToDashboard}
      />

      <main className="flex-1 p-4 md:p-8">
        <div className="max-w-6xl mx-auto space-y-6">
          {profileError && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-sm"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{profileError}</span>
            </div>
          )}

          {view === 'dashboard' && (
            <ProjectDashboard
              onNewProject={handleNewProject}
              onOpenProject={handleOpenProject}
              onProjectDeleted={handleProjectDeleted}
            />
          )}

          {view === 'form' && (
            <div className="max-w-3xl mx-auto space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={handleBackToDashboard}
                  className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Terug naar overzicht
                </button>

                {activeProjectId && !isAdmin && (
                  <span
                    className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                      activeProjectStatus === 'goedgekeurd'
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-amber-50 text-amber-800 border-amber-200'
                    }`}
                  >
                    {activeProjectStatus === 'goedgekeurd' && (
                      <Lock className="w-3 h-3" />
                    )}
                    {activeProjectStatus === 'goedgekeurd'
                      ? 'Goedgekeurd'
                      : 'Concept'}
                  </span>
                )}
              </div>

              {renderAdminStatusBar()}
              {renderRenterLockBanner()}

              {saveError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{saveError}</span>
                </div>
              )}

              <Form
                key={formSessionKey}
                initialData={params || undefined}
                projectTitle={projectTitle}
                onProjectTitleChange={setProjectTitle}
                onSubmit={handleGenerate}
                onSave={
                  canEditCurrentProject
                    ? (currentParams) => handleSaveProject(currentParams)
                    : undefined
                }
                saving={saving}
                readOnly={isLockedForCurrentUser}
                onViewSchedule={
                  tasks.length > 0 ? () => setView('schedule') : undefined
                }
              />
            </div>
          )}

          {view === 'schedule' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={handleBackToDashboard}
                    className="inline-flex items-center gap-1.5 text-sm font-medium text-slate-600 hover:text-slate-900 transition-colors"
                  >
                    <ArrowLeft className="w-4 h-4" />
                    Terug naar overzicht
                  </button>
                  <span className="text-slate-300">|</span>
                  <button
                    type="button"
                    onClick={() => setView('form')}
                    className="text-sm font-medium text-blue-600 hover:underline"
                  >
                    {isLockedForCurrentUser
                      ? '← Bekijk ingevoerde gegevens'
                      : '← Pas input aan'}
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    disabled={exportingPdf}
                    onClick={handleExportPdf}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-slate-900 hover:bg-slate-800 disabled:bg-slate-500 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
                  >
                    {exportingPdf ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <FileDown className="w-4 h-4" />
                    )}
                    {exportingPdf
                      ? 'PDF genereren...'
                      : 'Exporteer PDF (Contract & Call-sheet)'}
                  </button>

                  {canEditCurrentProject && (
                    <>
                      <button
                        type="button"
                        onClick={handleOpenAddTask}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-white hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg border border-slate-300 shadow-sm transition-colors"
                      >
                        <Plus className="w-4 h-4 text-blue-600" />
                        Extra taak toevoegen
                      </button>

                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleSaveProject()}
                        className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors"
                      >
                        {saving ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Save className="w-4 h-4" />
                        )}
                        {saving ? 'Opslaan...' : 'Project Opslaan'}
                      </button>
                    </>
                  )}
                </div>
              </div>

              {renderAdminStatusBar()}
              {renderRenterLockBanner()}

              {saveError && (
                <div
                  role="alert"
                  className="flex items-start gap-2.5 p-3.5 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{saveError}</span>
                </div>
              )}

              <div className="bg-white p-6 rounded-lg shadow-sm border overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
                  <div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="text-xl font-semibold text-slate-900">
                        {projectTitle
                          ? `${projectTitle} — Gegenereerde Planning`
                          : 'Gegenereerde Planning'}
                      </h2>
                      {hasManualEdits && (
                        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200">
                          Handmatig aangepast
                        </span>
                      )}
                    </div>
                    {activeProjectId ? (
                      <p className="text-xs text-slate-500 mt-0.5">
                        Opgeslagen project
                        {canEditCurrentProject
                          ? ' · Klik op een taakblok om het handmatig aan te passen'
                          : ''}
                      </p>
                    ) : (
                      <p className="text-xs text-amber-600 mt-0.5">
                        Nog niet opgeslagen — klik op "Project Opslaan" om deze
                        planning te bewaren.
                      </p>
                    )}
                  </div>

                  {activeProjectId && !isAdmin && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                        activeProjectStatus === 'goedgekeurd'
                          ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                          : 'bg-amber-50 text-amber-800 border-amber-200'
                      }`}
                    >
                      {activeProjectStatus === 'goedgekeurd' && (
                        <Lock className="w-3 h-3" />
                      )}
                      {activeProjectStatus === 'goedgekeurd'
                        ? 'Goedgekeurd'
                        : 'Concept'}
                    </span>
                  )}
                </div>

                {tasks.length === 0 ? (
                  <div className="py-12 text-center border border-dashed border-slate-200 rounded-lg space-y-3">
                    <p className="text-sm text-slate-500">
                      Er staan momenteel geen taken in dit tijdschema.
                    </p>
                    {canEditCurrentProject && (
                      <button
                        type="button"
                        onClick={handleOpenAddTask}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
                      >
                        <Plus className="w-4 h-4" />
                        Extra taak toevoegen
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="space-y-12">
                    <div>
                      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                        <h3 className="text-base font-medium text-slate-500 uppercase tracking-wide">
                          Visuele Tijdlijn
                        </h3>
                        {canEditCurrentProject && (
                          <span className="text-xs text-slate-400">
                            Klik op een taakblok om te bewerken
                          </span>
                        )}
                      </div>
                      <GanttChart
                        tasks={tasks}
                        canEdit={canEditCurrentProject}
                        onTaskClick={handleOpenEditTask}
                      />
                    </div>

                    <div className="pt-8 border-t border-slate-100">
                      <h3 className="text-base font-medium text-slate-500 uppercase tracking-wide mb-4">
                        Gedetailleerd Schema
                      </h3>
                      <div className="max-w-3xl">
                        <ScheduleList
                          tasks={tasks}
                          canEdit={canEditCurrentProject}
                          onTaskClick={handleOpenEditTask}
                        />
                      </div>
                    </div>
                  </div>
                )}

                {renderTechnicianNotesSection()}

                <div className="mt-10 pt-4 border-t border-gray-100 flex items-start gap-4 text-amber-800 bg-amber-50 p-4 rounded-md">
                  <p className="text-sm font-medium">
                    "De uiteindelijke beslissingsbevoegdheid op technisch vlak ligt bij de zaaltechnicus."
                  </p>
                </div>
              </div>
            </div>
          )}
        </div>
      </main>

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-lg bg-emerald-600 text-white text-sm font-medium shadow-lg"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      <TaskEditModal
        isOpen={taskModalOpen}
        task={editingTask}
        defaultDate={getDefaultTaskDate()}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingTask(null);
        }}
        onSave={handleSaveTaskBlock}
        onDelete={handleDeleteTaskBlock}
      />

      {pendingRecalcParams && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          onClick={() => setPendingRecalcParams(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="recalc-warning-title"
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <div className="space-y-1.5">
                <h3
                  id="recalc-warning-title"
                  className="text-lg font-semibold text-slate-900"
                >
                  Planning opnieuw genereren?
                </h3>
                <p className="text-sm text-slate-600 leading-relaxed">
                  Opgelet: als je opnieuw genereert, worden handmatige
                  wijzigingen aan het tijdschema overschreven. Doorgaan?
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setPendingRecalcParams(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors"
              >
                Annuleren
              </button>
              <button
                type="button"
                onClick={() => executeScheduleGeneration(pendingRecalcParams)}
                className="px-4 py-2 text-sm font-semibold text-white bg-amber-600 hover:bg-amber-700 rounded-lg shadow-sm transition-colors"
              >
                Doorgaan
              </button>
            </div>
          </div>
        </div>
      )}

      {isAdmin && (
        <UserManagementModal
          isOpen={isUserManagementOpen}
          onClose={() => setIsUserManagementOpen(false)}
        />
      )}
    </div>
  );
}

export default App;
