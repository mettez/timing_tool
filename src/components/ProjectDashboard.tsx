import { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Building2,
  Calendar,
  FolderKanban,
  FolderOpen,
  Loader2,
  Lock,
  Plus,
  Search,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useAuth } from '../contexts/useAuth';
import type { Project, ProjectStatus } from '../types';
import {
  deleteProject,
  formatDutchDate,
  getFirstShowDate,
  subscribeToProjects,
} from '../services/projectsService';
import { getFirebaseErrorMessage } from '../utils/firebaseErrors';

interface ProjectDashboardProps {
  onNewProject: () => void;
  onOpenProject: (project: Project) => void;
  onProjectDeleted: (projectId: string) => void;
}

export default function ProjectDashboard({
  onNewProject,
  onOpenProject,
  onProjectDeleted,
}: ProjectDashboardProps) {
  const { user, isAdmin } = useAuth();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | ProjectStatus>('all');
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!user) return;
    setLoading(true);
    setError(null);

    const unsubscribe = subscribeToProjects(
      user.uid,
      isAdmin,
      (loadedProjects) => {
        setProjects(loadedProjects);
        setLoading(false);
        setError(null);
      },
      (err) => {
        console.error('Fout bij laden projecten:', err);
        setError(getFirebaseErrorMessage(err));
        setLoading(false);
      }
    );

    return () => unsubscribe();
  }, [user, isAdmin]);

  useEffect(() => {
    if (!projectToDelete) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !deleting) {
        setProjectToDelete(null);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [projectToDelete, deleting]);

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return projects.filter((project) => {
      if (statusFilter !== 'all' && project.status !== statusFilter) {
        return false;
      }
      if (!q) return true;
      const firstDate = formatDutchDate(
        getFirstShowDate(project.formData)
      ).toLowerCase();
      return (
        project.title.toLowerCase().includes(q) ||
        project.userName.toLowerCase().includes(q) ||
        project.organization.toLowerCase().includes(q) ||
        project.userEmail.toLowerCase().includes(q) ||
        firstDate.includes(q)
      );
    });
  }, [projects, searchQuery, statusFilter]);

  const handleConfirmDelete = async () => {
    if (!projectToDelete) return;
    setDeleting(true);
    setError(null);
    try {
      const deletedId = projectToDelete.id;
      await deleteProject(deletedId);
      setProjectToDelete(null);
      onProjectDeleted(deletedId);
    } catch (err) {
      setError(getFirebaseErrorMessage(err));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">
            {isAdmin ? 'Alle Projecten' : 'Mijn Projecten'}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {isAdmin
              ? 'Beheer en bekijk alle ingediende technische planningen.'
              : 'Beheer je opgeslagen technische planningen of start een nieuw project.'}
          </p>
        </div>

        <button
          type="button"
          onClick={onNewProject}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg shadow-sm transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          Nieuw Project
        </button>
      </div>

      {isAdmin && (
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-sm flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Zoek op projectnaam, indiener, organisatie of datum..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>
          <select
            aria-label="Filter op status"
            value={statusFilter}
            onChange={(e) =>
              setStatusFilter(e.target.value as 'all' | ProjectStatus)
            }
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 sm:w-48"
          >
            <option value="all">Alle statussen</option>
            <option value="concept">Concept</option>
            <option value="goedgekeurd">Goedgekeurd</option>
          </select>
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2.5 p-4 rounded-lg bg-red-50 border border-red-200 text-red-700 text-sm"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm py-16 flex flex-col items-center justify-center gap-3 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <p className="text-sm">Projecten laden...</p>
        </div>
      ) : filteredProjects.length === 0 ? (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm py-14 px-6 text-center space-y-4">
          <div className="inline-flex items-center justify-center w-12 h-12 rounded-full bg-slate-100 text-slate-400">
            <FolderKanban className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="text-base font-semibold text-slate-900">
              {projects.length === 0
                ? 'Nog geen projecten opgeslagen'
                : 'Geen projecten gevonden'}
            </h3>
            <p className="text-sm text-slate-500 max-w-md mx-auto">
              {projects.length === 0
                ? 'Klik op "+ Nieuw Project" om je eerste technische planning aan te maken en op te slaan.'
                : 'Pas je zoekterm of statusfilter aan om andere projecten te bekijken.'}
            </p>
          </div>
          {projects.length === 0 && (
            <button
              type="button"
              onClick={onNewProject}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nieuw Project
            </button>
          )}
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold uppercase tracking-wide text-slate-500">
                  <th className="py-3.5 px-5">Projectnaam</th>
                  <th className="py-3.5 px-5">Eerste showdatum</th>
                  {isAdmin && <th className="py-3.5 px-5">Ingediend door</th>}
                  <th className="py-3.5 px-5">Status</th>
                  <th className="py-3.5 px-5 text-right">Acties</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-sm">
                {filteredProjects.map((project) => {
                  const firstShowDate = getFirstShowDate(project.formData);
                  const showCount = project.formData?.showCount || 1;

                  return (
                    <tr
                      key={project.id}
                      className="hover:bg-slate-50/80 transition-colors"
                    >
                      <td className="py-4 px-5">
                        <div className="font-semibold text-slate-900">
                          {project.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">
                          {project.formData?.isMusical
                            ? 'Musical'
                            : 'Voorstelling'}{' '}
                          · {showCount} voorstelling{showCount === 1 ? '' : 'en'}
                        </div>
                      </td>

                      <td className="py-4 px-5 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5 text-slate-700">
                          <Calendar className="w-4 h-4 text-slate-400" />
                          <span>{formatDutchDate(firstShowDate)}</span>
                        </div>
                      </td>

                      {isAdmin && (
                        <td className="py-4 px-5">
                          <div className="flex items-center gap-1.5 text-slate-800 font-medium">
                            <UserIcon className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                            <span>
                              {project.userName || project.userEmail || 'Onbekend'}
                            </span>
                          </div>
                          {project.organization && (
                            <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{project.organization}</span>
                            </div>
                          )}
                        </td>
                      )}

                      <td className="py-4 px-5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold border ${
                            project.status === 'goedgekeurd'
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-amber-50 text-amber-800 border-amber-200'
                          }`}
                        >
                          {project.status === 'goedgekeurd' ? (
                            <>
                              <Lock className="w-3 h-3" />
                              Goedgekeurd
                            </>
                          ) : (
                            'Concept'
                          )}
                        </span>
                      </td>

                      <td className="py-4 px-5 whitespace-nowrap text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => onOpenProject(project)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-lg transition-colors"
                          >
                            <FolderOpen className="w-3.5 h-3.5" />
                            Openen
                          </button>
                          <button
                            type="button"
                            disabled={!isAdmin && project.status === 'goedgekeurd'}
                            onClick={() => {
                              if (isAdmin || project.status !== 'goedgekeurd') {
                                setProjectToDelete(project);
                              }
                            }}
                            title={
                              !isAdmin && project.status === 'goedgekeurd'
                                ? 'Goedgekeurde projecten zijn vergrendeld en kunnen niet verwijderd worden'
                                : undefined
                            }
                            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                              !isAdmin && project.status === 'goedgekeurd'
                                ? 'text-slate-400 bg-slate-50 border-slate-200 cursor-not-allowed'
                                : 'text-red-700 bg-white hover:bg-red-50 border-red-200'
                            }`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            Verwijderen
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {projectToDelete && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[1px]"
          onClick={() => !deleting && setProjectToDelete(null)}
          role="dialog"
          aria-modal="true"
          aria-labelledby="delete-project-title"
        >
          <div
            className="bg-white rounded-xl shadow-xl border border-slate-200 w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="space-y-1.5">
              <h3
                id="delete-project-title"
                className="text-lg font-semibold text-slate-900"
              >
                Project verwijderen?
              </h3>
              <p className="text-sm text-slate-600">
                Weet je zeker dat je{' '}
                <span className="font-semibold text-slate-900">
                  "{projectToDelete.title}"
                </span>{' '}
                wilt verwijderen? Deze actie kan niet ongedaan worden gemaakt.
              </p>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setProjectToDelete(null)}
                className="px-4 py-2 text-sm font-medium text-slate-700 bg-white hover:bg-slate-100 border border-slate-300 rounded-lg transition-colors disabled:opacity-50"
              >
                Annuleren
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors disabled:opacity-50"
              >
                {deleting && <Loader2 className="w-4 h-4 animate-spin" />}
                Verwijderen
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
