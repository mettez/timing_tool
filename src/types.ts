export interface ShowTiming {
  id: string;
  date: string;
  startTime: string;
  endTime: string;
}

export interface ProductionParams {
  isMusical: boolean;
  showCount: number;
  shows: ShowTiming[];
  scenesCount: number;
  stageSize: number;
  musicalScenesCount: number;
  micsCount: number;
  hasDressRehearsal: boolean;
  dressRehearsalDate: string;
  dressRehearsalStartTime: string;
  dressRehearsalEndTime: string;
  hasFixedSoundcheck: boolean;
  soundcheckDate: string;
  soundcheckStartTime: string;
  soundcheckEndTime: string;
  hasExtraRehearsal: boolean;
  extraRehearsalName: string;
  extraRehearsalDate: string;
  extraRehearsalStartTime: string;
  extraRehearsalEndTime: string;
}

export type Technician = "Licht" | "Geluid" | "Beide";

export interface ScheduleTask {
  id: string;
  name: string;
  technician: Technician;
  start: Date;
  end: Date;
  durationMinutes: number;
  isBreak?: boolean;
  isFixedEvent?: boolean;
}

export interface ScheduleDay {
  date: Date;
  tasks: ScheduleTask[];
}

export type UserRole = 'huurder' | 'admin';

export interface UserProfile {
  uid: string;
  email: string;
  name: string;
  organization?: string;
  role: UserRole;
  createdAt: Date | null;
}

export type ProjectStatus = 'concept' | 'goedgekeurd';

export interface SerializedScheduleTask {
  id: string;
  name: string;
  technician: Technician;
  start: string;
  end: string;
  durationMinutes: number;
  isBreak: boolean;
  isFixedEvent: boolean;
}

export interface Project {
  id: string;
  title: string;
  userId: string;
  userEmail: string;
  userName: string;
  organization: string;
  status: ProjectStatus;
  formData: ProductionParams;
  scheduleData: ScheduleTask[];
  hasManualEdits: boolean;
  technicianNotes: string;
  createdAt: Date | null;
  updatedAt: Date | null;
}
