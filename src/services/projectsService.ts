import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import type {
  ProductionParams,
  Project,
  ProjectStatus,
  ScheduleTask,
  SerializedScheduleTask,
  ShowTiming,
  Technician,
} from '../types';

function parseDateValue(value: unknown): Date | null {
  if (value instanceof Timestamp) return value.toDate();
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'string' || typeof value === 'number') {
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }
  return null;
}

function sanitizeShowTiming(show: ShowTiming, idx: number): ShowTiming {
  return {
    id: show.id || String(idx + 1),
    date: show.date || '',
    startTime: show.startTime || '20:00',
    endTime: show.endTime || '22:30',
  };
}

export function sanitizeFormData(params: ProductionParams): ProductionParams {
  return {
    isMusical: Boolean(params.isMusical),
    showCount: Number(params.showCount) || 1,
    shows: Array.isArray(params.shows)
      ? params.shows.map(sanitizeShowTiming)
      : [{ id: '1', date: '', startTime: '20:00', endTime: '22:30' }],
    scenesCount: Number(params.scenesCount) || 0,
    stageSize: Number(params.stageSize) || 0,
    musicalScenesCount: Number(params.musicalScenesCount) || 0,
    micsCount: Number(params.micsCount) || 0,
    hasDressRehearsal: Boolean(params.hasDressRehearsal),
    dressRehearsalDate: params.dressRehearsalDate || '',
    dressRehearsalStartTime: params.dressRehearsalStartTime || '20:00',
    dressRehearsalEndTime: params.dressRehearsalEndTime || '22:30',
    hasFixedSoundcheck: Boolean(params.hasFixedSoundcheck),
    soundcheckDate: params.soundcheckDate || '',
    soundcheckStartTime: params.soundcheckStartTime || '15:00',
    soundcheckEndTime: params.soundcheckEndTime || '16:00',
    hasExtraRehearsal: Boolean(params.hasExtraRehearsal),
    extraRehearsalName: params.extraRehearsalName || 'Montage repetitie',
    extraRehearsalDate: params.extraRehearsalDate || '',
    extraRehearsalStartTime: params.extraRehearsalStartTime || '14:00',
    extraRehearsalEndTime: params.extraRehearsalEndTime || '17:00',
  };
}

export function serializeScheduleTasks(
  tasks: ScheduleTask[]
): SerializedScheduleTask[] {
  return tasks.map((task) => ({
    id: task.id,
    name: task.name,
    technician: task.technician,
    start:
      task.start instanceof Date
        ? task.start.toISOString()
        : new Date(task.start).toISOString(),
    end:
      task.end instanceof Date
        ? task.end.toISOString()
        : new Date(task.end).toISOString(),
    durationMinutes: Number(task.durationMinutes) || 0,
    isBreak: Boolean(task.isBreak),
    isFixedEvent: Boolean(task.isFixedEvent),
  }));
}

export function deserializeScheduleTasks(raw: unknown): ScheduleTask[] {
  if (!Array.isArray(raw)) return [];

  const result: ScheduleTask[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue;
    const record = item as Record<string, unknown>;
    const start = parseDateValue(record.start);
    const end = parseDateValue(record.end);
    if (!start || !end) continue;

    const techRaw = record.technician;
    const technician: Technician =
      techRaw === 'Licht' || techRaw === 'Geluid' || techRaw === 'Beide'
        ? techRaw
        : 'Beide';

    result.push({
      id:
        typeof record.id === 'string'
          ? record.id
          : Math.random().toString(36).slice(2, 11),
      name: typeof record.name === 'string' ? record.name : '',
      technician,
      start,
      end,
      durationMinutes: Number(record.durationMinutes) || 0,
      isBreak: Boolean(record.isBreak),
      isFixedEvent: Boolean(record.isFixedEvent),
    });
  }

  return result;
}

function parseProjectDoc(id: string, data: Record<string, unknown>): Project {
  const status: ProjectStatus =
    data.status === 'goedgekeurd' ? 'goedgekeurd' : 'concept';

  const rawForm =
    data.formData && typeof data.formData === 'object'
      ? (data.formData as ProductionParams)
      : ({} as ProductionParams);

  return {
    id,
    title: typeof data.title === 'string' ? data.title : 'Naamloos project',
    userId: typeof data.userId === 'string' ? data.userId : '',
    userEmail: typeof data.userEmail === 'string' ? data.userEmail : '',
    userName: typeof data.userName === 'string' ? data.userName : '',
    organization: typeof data.organization === 'string' ? data.organization : '',
    status,
    formData: sanitizeFormData(rawForm),
    scheduleData: deserializeScheduleTasks(data.scheduleData),
    hasManualEdits: Boolean(data.hasManualEdits),
    technicianNotes:
      typeof data.technicianNotes === 'string' ? data.technicianNotes : '',
    createdAt: parseDateValue(data.createdAt),
    updatedAt: parseDateValue(data.updatedAt),
  };
}

export function getFirstShowDate(formData: ProductionParams): string | null {
  if (!formData?.shows || formData.shows.length === 0) return null;
  const validDates = formData.shows
    .map((s) => s.date?.trim())
    .filter((d): d is string => Boolean(d))
    .sort();
  return validDates.length > 0 ? validDates[0] : null;
}

export function formatDutchDate(isoDateStr: string | null): string {
  if (!isoDateStr) return 'Nog niet ingevuld';
  const [year, month, day] = isoDateStr.split('-').map(Number);
  if (!year || !month || !day) return isoDateStr;
  const date = new Date(year, month - 1, day);
  if (Number.isNaN(date.getTime())) return isoDateStr;
  return date.toLocaleDateString('nl-BE', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export function subscribeToProjects(
  userId: string,
  isAdmin: boolean,
  onData: (projects: Project[]) => void,
  onError: (err: unknown) => void
): Unsubscribe {
  if (!db) {
    onError(new Error('Firebase is niet geconfigureerd.'));
    return () => {};
  }

  const projectsRef = collection(db, 'projects');
  const q = isAdmin
    ? projectsRef
    : query(projectsRef, where('userId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const projects = snapshot.docs.map((docSnap) =>
        parseProjectDoc(docSnap.id, docSnap.data() as Record<string, unknown>)
      );
      projects.sort((a, b) => {
        const timeA = (a.updatedAt ?? a.createdAt)?.getTime() ?? 0;
        const timeB = (b.updatedAt ?? b.createdAt)?.getTime() ?? 0;
        return timeB - timeA;
      });
      onData(projects);
    },
    (err) => {
      onError(err);
    }
  );
}

export interface CreateProjectInput {
  title: string;
  userId: string;
  userEmail: string;
  userName: string;
  organization: string;
  status?: ProjectStatus;
  formData: ProductionParams;
  scheduleData: ScheduleTask[];
  hasManualEdits?: boolean;
  technicianNotes?: string;
}

export async function createProject(input: CreateProjectInput): Promise<string> {
  if (!db) {
    throw new Error('Firebase is niet geconfigureerd.');
  }

  const docRef = await addDoc(collection(db, 'projects'), {
    title: input.title.trim(),
    userId: input.userId,
    userEmail: input.userEmail,
    userName: input.userName,
    organization: input.organization,
    status: input.status ?? ('concept' as ProjectStatus),
    formData: sanitizeFormData(input.formData),
    scheduleData: serializeScheduleTasks(input.scheduleData),
    hasManualEdits: Boolean(input.hasManualEdits),
    technicianNotes: input.technicianNotes ?? '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  return docRef.id;
}

export interface UpdateProjectInput {
  projectId: string;
  title: string;
  formData: ProductionParams;
  scheduleData: ScheduleTask[];
  hasManualEdits: boolean;
  /** Admin-only fields; omitted for non-admin writes so rules remain strict */
  status?: ProjectStatus;
  technicianNotes?: string;
}

export async function updateProject(input: UpdateProjectInput): Promise<void> {
  if (!db) {
    throw new Error('Firebase is niet geconfigureerd.');
  }

  const payload: Record<string, unknown> = {
    title: input.title.trim(),
    formData: sanitizeFormData(input.formData),
    scheduleData: serializeScheduleTasks(input.scheduleData),
    hasManualEdits: Boolean(input.hasManualEdits),
    updatedAt: serverTimestamp(),
  };

  if (input.status !== undefined) {
    payload.status = input.status;
  }
  if (input.technicianNotes !== undefined) {
    payload.technicianNotes = input.technicianNotes;
  }

  await updateDoc(doc(db, 'projects', input.projectId), payload);
}

export async function updateProjectStatus(
  projectId: string,
  status: ProjectStatus
): Promise<void> {
  if (!db) {
    throw new Error('Firebase is niet geconfigureerd.');
  }

  await updateDoc(doc(db, 'projects', projectId), {
    status,
    updatedAt: serverTimestamp(),
  });
}

export async function updateProjectTechnicianNotes(
  projectId: string,
  technicianNotes: string
): Promise<void> {
  if (!db) {
    throw new Error('Firebase is niet geconfigureerd.');
  }

  await updateDoc(doc(db, 'projects', projectId), {
    technicianNotes,
    updatedAt: serverTimestamp(),
  });
}

export async function deleteProject(projectId: string): Promise<void> {
  if (!db) {
    throw new Error('Firebase is niet geconfigureerd.');
  }

  await deleteDoc(doc(db, 'projects', projectId));
}
