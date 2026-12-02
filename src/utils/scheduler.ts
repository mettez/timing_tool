import { addDays, addMinutes, isAfter, parse, set, differenceInMinutes, format } from 'date-fns';
import type { ProductionParams, ScheduleTask, Technician, ShowTiming } from '../types';

function generateId() {
  return Math.random().toString(36).substr(2, 9);
}

class TechnicianTimeline {
  currentTime: Date;
  name: Technician;
  tasks: ScheduleTask[] = [];
  dailyWorkMinutes: number = 0;
  fixedWorkMinsMap: Record<string, number> = {};
  dayOverrides: Record<string, number> = {};

  constructor(name: Technician, startDate: Date, fixedMap: Record<string, number>, overrides: Record<string, number>) {
    this.name = name;
    this.currentTime = startDate;
    this.fixedWorkMinsMap = fixedMap;
    this.dayOverrides = overrides;
    this.dailyWorkMinutes = this.getFixedMins(startDate);
  }

  getFixedMins(date: Date) {
    return this.fixedWorkMinsMap[format(date, 'yyyy-MM-dd')] || 0;
  }

  isShowDay(date: Date) {
    return this.getFixedMins(date) > 0;
  }

  advanceToNextWorkableTime() {
    const break1Start = set(this.currentTime, { hours: 12, minutes: 0, seconds: 0 });
    const break1End = set(this.currentTime, { hours: 13, minutes: 0, seconds: 0 });
    const break2Start = set(this.currentTime, { hours: 17, minutes: 0, seconds: 0 });
    const break2End = set(this.currentTime, { hours: 18, minutes: 0, seconds: 0 });

    if (this.currentTime >= break1Start && this.currentTime < break1End) {
      this.addBreakTask(this.currentTime, break1End, "Pauze (Middag)");
      this.currentTime = break1End;
    } else if (!this.isShowDay(this.currentTime) && this.currentTime >= break2Start && this.currentTime < break2End) {
      this.addBreakTask(this.currentTime, break2End, "Pauze (Avond)");
      this.currentTime = break2End;
    }

    if (this.dailyWorkMinutes >= 660) {
      const nextDayStr = format(addDays(this.currentTime, 1), 'yyyy-MM-dd');
      const overrideMins = this.dayOverrides[nextDayStr];
      const startH = overrideMins !== undefined ? Math.floor(overrideMins / 60) : 9;
      const startM = overrideMins !== undefined ? overrideMins % 60 : 0;

      this.currentTime = set(addDays(this.currentTime, 1), { hours: startH, minutes: startM, seconds: 0 });
      this.dailyWorkMinutes = this.getFixedMins(this.currentTime);
    }
  }

  addBreakTask(start: Date, end: Date, name: string) {
      if (isAfter(end, start)) {
          this.tasks.push({
            id: generateId(),
            name,
            technician: this.name,
            start,
            end,
            durationMinutes: differenceInMinutes(end, start),
            isBreak: true
          });
      }
  }

  scheduleTask(name: string, durationMinutes: number, syncWith?: TechnicianTimeline, preventSplit: boolean = false): void {
    if (preventSplit && durationMinutes <= 660) {
      if (this.dailyWorkMinutes + durationMinutes > 660) {
         const nextDayStr = format(addDays(this.currentTime, 1), 'yyyy-MM-dd');
         const overrideMins = this.dayOverrides[nextDayStr];
         const startH = overrideMins !== undefined ? Math.floor(overrideMins / 60) : 9;
         const startM = overrideMins !== undefined ? overrideMins % 60 : 0;
         
         this.currentTime = set(addDays(this.currentTime, 1), { hours: startH, minutes: startM, seconds: 0 });
         this.dailyWorkMinutes = this.getFixedMins(this.currentTime);

         if (syncWith) {
             syncWith.currentTime = this.currentTime;
             syncWith.dailyWorkMinutes = this.dailyWorkMinutes;
         }
      }
    }

    let remainingDuration = durationMinutes;

    while (remainingDuration > 0) {
      this.advanceToNextWorkableTime();

      const break1Start = set(this.currentTime, { hours: 12, minutes: 0, seconds: 0 });
      const break2Start = set(this.currentTime, { hours: 17, minutes: 0, seconds: 0 });

      let maxContinuousWork = 660 - this.dailyWorkMinutes;
      let nextBreak = addMinutes(this.currentTime, maxContinuousWork);

      if (this.currentTime < break1Start) {
        nextBreak = new Date(Math.min(nextBreak.getTime(), break1Start.getTime()));
      } else if (!this.isShowDay(this.currentTime) && this.currentTime < break2Start) {
        nextBreak = new Date(Math.min(nextBreak.getTime(), break2Start.getTime()));
      }

      let availableTime = differenceInMinutes(nextBreak, this.currentTime);
      if (availableTime <= 0) availableTime = maxContinuousWork;

      if (!this.isShowDay(this.currentTime)) {
          const break1EndC = set(this.currentTime, {hours: 13, minutes:0});
          if (this.currentTime < break2Start && this.currentTime >= break1EndC) {
              if (remainingDuration <= availableTime + 30) {
                   availableTime += 30;
                   nextBreak = addMinutes(this.currentTime, availableTime);
              }
          }
      }

      let stepDuration = Math.min(remainingDuration, availableTime);
      if (stepDuration <= 0) stepDuration = remainingDuration;
      
      if (maxContinuousWork <= 0) {
          this.advanceToNextWorkableTime();
          continue;
      }

      stepDuration = Math.min(stepDuration, maxContinuousWork);
      const end = addMinutes(this.currentTime, stepDuration);
      
      this.tasks.push({
        id: generateId(),
        name: name,
        technician: this.name,
        start: this.currentTime,
        end: end,
        durationMinutes: stepDuration,
      });

      this.currentTime = end;
      this.dailyWorkMinutes += stepDuration;
      remainingDuration -= stepDuration;

      if (syncWith) {
          syncWith.currentTime = end;
          syncWith.dailyWorkMinutes += stepDuration;
          syncWith.tasks.push({
              id: generateId(),
              name: name,
              technician: syncWith.name,
              start: addMinutes(end, -stepDuration),
              end: end,
              durationMinutes: stepDuration
          });
      }
    }
  }

  sync(otherTime: Date, syncDailyMins: number) {
      if (isAfter(otherTime, this.currentTime)) {
          this.currentTime = otherTime;
          this.dailyWorkMinutes = syncDailyMins;
      }
  }
}

function simulateSchedule(
    params: ProductionParams, 
    fixedMinsMap: Record<string, number>, 
    testStart: Date, 
    showArr: ShowTiming[],
    dayOverrides: Record<string, number> = {}
): ScheduleTask[] {
    const licht = new TechnicianTimeline("Licht", testStart, fixedMinsMap, dayOverrides);
    const geluid = new TechnicianTimeline("Geluid", testStart, fixedMinsMap, dayOverrides);

    licht.scheduleTask("Basisopbouw Licht", 120);
    geluid.sync(licht.currentTime, licht.dailyWorkMinutes);

    if (params.stageSize > 15) {
        geluid.scheduleTask("Opbouw Podium", 60);
    }

    geluid.scheduleTask("Basisopbouw Audio", 60);

    let lichtProgDuration = params.scenesCount * 15;
    if (params.isMusical) {
        lichtProgDuration += params.musicalScenesCount * 15;
    }
    
    if (lichtProgDuration > 0) {
        licht.scheduleTask("Programmeren Licht", lichtProgDuration);
    }

    if (params.isMusical && params.musicalScenesCount > 0) {
        const audioMixerDuration = params.musicalScenesCount * 15;
        geluid.scheduleTask("Audiomixer Programmatie", audioMixerDuration);
    }

    if (!params.hasFixedSoundcheck) {
        const waitForLichtT = isAfter(licht.currentTime, geluid.currentTime) ? licht.currentTime : geluid.currentTime;
        geluid.sync(waitForLichtT, Math.max(licht.dailyWorkMinutes, geluid.dailyWorkMinutes));
        geluid.scheduleTask("Soundcheck", 60);
    } else if (params.soundcheckDate && params.soundcheckStartTime && params.soundcheckEndTime) {
        const parsedStart = parse(`${params.soundcheckDate} ${params.soundcheckStartTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const parsedEnd = parse(`${params.soundcheckDate} ${params.soundcheckEndTime}`, 'yyyy-MM-dd HH:mm', new Date());
        geluid.tasks.push({ id: generateId(), name: "Soundcheck", technician: "Geluid", start: parsedStart, end: parsedEnd, durationMinutes: differenceInMinutes(parsedEnd, parsedStart), isFixedEvent: true });
    }

    if (params.isMusical && params.musicalScenesCount > 0) {
        const repetitieDuration = params.musicalScenesCount * 30;
        
        const startRep = isAfter(licht.currentTime, geluid.currentTime) ? licht.currentTime : geluid.currentTime;
        licht.sync(startRep, Math.max(licht.dailyWorkMinutes, geluid.dailyWorkMinutes));
        geluid.sync(startRep, Math.max(licht.dailyWorkMinutes, geluid.dailyWorkMinutes));

        licht.scheduleTask("On-stage repetitie", repetitieDuration, geluid, true);
    }

    if (params.hasExtraRehearsal && params.extraRehearsalDate && params.extraRehearsalStartTime && params.extraRehearsalEndTime) {
        const parsedStart = parse(`${params.extraRehearsalDate} ${params.extraRehearsalStartTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const parsedEnd = parse(`${params.extraRehearsalDate} ${params.extraRehearsalEndTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const dur = differenceInMinutes(parsedEnd, parsedStart);
        
        licht.tasks.push({ id: generateId(), name: params.extraRehearsalName || "Extra Repetitie", technician: "Licht", start: parsedStart, end: parsedEnd, durationMinutes: dur, isFixedEvent: true });
        geluid.tasks.push({ id: generateId(), name: params.extraRehearsalName || "Extra Repetitie", technician: "Geluid", start: parsedStart, end: parsedEnd, durationMinutes: dur, isFixedEvent: true });
    }

    if (params.hasDressRehearsal && params.dressRehearsalDate && params.dressRehearsalStartTime && params.dressRehearsalEndTime) {
        const parsedStart = parse(`${params.dressRehearsalDate} ${params.dressRehearsalStartTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const parsedEnd = parse(`${params.dressRehearsalDate} ${params.dressRehearsalEndTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const dur = differenceInMinutes(parsedEnd, parsedStart);
        
        licht.tasks.push({ id: generateId(), name: "Generale Repetitie", technician: "Licht", start: parsedStart, end: parsedEnd, durationMinutes: dur, isFixedEvent: true });
        geluid.tasks.push({ id: generateId(), name: "Generale Repetitie", technician: "Geluid", start: parsedStart, end: parsedEnd, durationMinutes: dur, isFixedEvent: true });
    }

    for (const show of showArr) {
        if (!show.date || !show.startTime || !show.endTime) continue;
        const parsedStart = parse(`${show.date} ${show.startTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const parsedEnd = parse(`${show.date} ${show.endTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const dur = differenceInMinutes(parsedEnd, parsedStart);
        
        licht.tasks.push({
            id: generateId(),
            name: "Voorstelling",
            technician: "Licht",
            start: parsedStart,
            end: parsedEnd,
            durationMinutes: dur,
            isFixedEvent: true
        });
        geluid.tasks.push({
            id: generateId(),
            name: "Voorstelling",
            technician: "Geluid",
            start: parsedStart,
            end: parsedEnd,
            durationMinutes: dur,
            isFixedEvent: true
        });
    }

    return [...licht.tasks, ...geluid.tasks].sort((a,b) => a.start.getTime() - b.start.getTime());
}

function searchOptimalScheduleFirstDay(
    params: ProductionParams, 
    fixedMinsMap: Record<string, number>, 
    criticalAnchorStart: Date, 
    showArr: ShowTiming[]
  ): {schedule: ScheduleTask[], testStart: Date} {
  
    const deadlineTime = set(criticalAnchorStart, { hours: 18, minutes: 30, seconds: 0 });
    const prepDeadline = criticalAnchorStart < deadlineTime ? criticalAnchorStart : deadlineTime;
  
    let testStart = new Date(prepDeadline);
    testStart.setMinutes(Math.floor(testStart.getMinutes() / 15) * 15, 0, 0);
  
    let bestSchedule: ScheduleTask[] = [];
  
    while (true) {
      testStart = addMinutes(testStart, -15);
      
      const h = testStart.getHours();
      if (h < 9 || h >= 22) {
          testStart = set(addDays(testStart, h < 9 ? -1 : 0), { hours: 21, minutes: 45, seconds: 0 });
      }
  
      const schedule = simulateSchedule(params, fixedMinsMap, testStart, showArr, {});
  
      const allPrepTasks = schedule.filter(t => !t.isBreak && !t.isFixedEvent);
      const maxEnd = allPrepTasks.length > 0 ? new Date(Math.max(...allPrepTasks.map(t => t.end.getTime()))) : testStart;
  
      if (maxEnd <= prepDeadline) {
        bestSchedule = schedule;
        break;
      }
  
      if (differenceInMinutes(prepDeadline, testStart) > 14 * 24 * 60) {
          break;
      }
    }
  
    return { schedule: bestSchedule, testStart };
}

export function generateSchedule(params: ProductionParams): ScheduleTask[] {
  if (params.shows.length === 0) return [];

  let showArr = [...params.shows].sort((a,b) => a.date.localeCompare(b.date) || a.startTime.localeCompare(b.startTime));
  const firstShowStr = showArr[0];
  const firstShowStart = firstShowStr.date && firstShowStr.startTime 
    ? parse(`${firstShowStr.date} ${firstShowStr.startTime}`, 'yyyy-MM-dd HH:mm', new Date())
    : new Date();

  let criticalAnchorStart = firstShowStart;
  const fixedMinsMap: Record<string, number> = {};

  if (params.hasDressRehearsal && params.dressRehearsalDate && params.dressRehearsalStartTime && params.dressRehearsalEndTime) {
      const parsedStart = parse(`${params.dressRehearsalDate} ${params.dressRehearsalStartTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const parsedEnd = parse(`${params.dressRehearsalDate} ${params.dressRehearsalEndTime}`, 'yyyy-MM-dd HH:mm', new Date());
      if (parsedStart < criticalAnchorStart) criticalAnchorStart = parsedStart;
      fixedMinsMap[params.dressRehearsalDate] = (fixedMinsMap[params.dressRehearsalDate] || 0) + differenceInMinutes(parsedEnd, parsedStart);
  }
  
  if (params.hasExtraRehearsal && params.extraRehearsalDate && params.extraRehearsalStartTime && params.extraRehearsalEndTime) {
      const parsedStart = parse(`${params.extraRehearsalDate} ${params.extraRehearsalStartTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const parsedEnd = parse(`${params.extraRehearsalDate} ${params.extraRehearsalEndTime}`, 'yyyy-MM-dd HH:mm', new Date());
      if (parsedStart < criticalAnchorStart) criticalAnchorStart = parsedStart;
      fixedMinsMap[params.extraRehearsalDate] = (fixedMinsMap[params.extraRehearsalDate] || 0) + differenceInMinutes(parsedEnd, parsedStart);
  }

  if (params.hasFixedSoundcheck && params.soundcheckDate && params.soundcheckStartTime && params.soundcheckEndTime) {
      const parsedStart = parse(`${params.soundcheckDate} ${params.soundcheckStartTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const parsedEnd = parse(`${params.soundcheckDate} ${params.soundcheckEndTime}`, 'yyyy-MM-dd HH:mm', new Date());
      if (parsedStart < criticalAnchorStart) criticalAnchorStart = parsedStart;
      fixedMinsMap[params.soundcheckDate] = (fixedMinsMap[params.soundcheckDate] || 0) + differenceInMinutes(parsedEnd, parsedStart);
  }

  for (const show of showArr) {
      if (!show.date || !show.startTime || !show.endTime) continue;
      const parsedStart = parse(`${show.date} ${show.startTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const parsedEnd = parse(`${show.date} ${show.endTime}`, 'yyyy-MM-dd HH:mm', new Date());
      fixedMinsMap[show.date] = (fixedMinsMap[show.date] || 0) + differenceInMinutes(parsedEnd, parsedStart);
  }

  const { schedule, testStart } = searchOptimalScheduleFirstDay(params, fixedMinsMap, criticalAnchorStart, showArr);

  const prepTasks = schedule.filter(t => !t.isBreak && !t.isFixedEvent);
  const uniqueDaysStr = Array.from(new Set(prepTasks.map(t => format(t.start, 'yyyy-MM-dd')))).sort();

  const deadlineTime = set(criticalAnchorStart, { hours: 18, minutes: 30, seconds: 0 });
  const prepDeadline = criticalAnchorStart < deadlineTime ? criticalAnchorStart : deadlineTime;

  let bestSchedule = schedule;
  let currentOverrides: Record<string, number> = {};

  for (let i = 1; i < uniqueDaysStr.length; i++) {
      const dayStr = uniqueDaysStr[i];

      for (let testMins = 9 * 60 + 15; testMins <= 18 * 60; testMins += 15) {
          const testOverrides = { ...currentOverrides, [dayStr]: testMins };
          const testSched = simulateSchedule(params, fixedMinsMap, testStart, showArr, testOverrides);
          
          const testPrep = testSched.filter(t => !t.isBreak && !t.isFixedEvent);
          const maxEnd = testPrep.length > 0 ? new Date(Math.max(...testPrep.map(t => t.end.getTime()))) : testStart;
          
          const newUniqueDaysStr = Array.from(new Set(testPrep.map(t => format(t.start, 'yyyy-MM-dd')))).sort();
          
          if (maxEnd <= prepDeadline && newUniqueDaysStr.length <= uniqueDaysStr.length) {
              bestSchedule = testSched;
              currentOverrides = testOverrides;
          } else {
              break;
          }
      }
  }

  return bestSchedule;
}
