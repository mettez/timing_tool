import { format } from 'date-fns';
import type { ProductionParams, ProjectStatus, ScheduleTask } from '../types';
import { formatDutchDate, getFirstShowDate } from '../services/projectsService';

export interface PdfExportPayload {
  title: string;
  status: ProjectStatus;
  userName: string;
  userEmail: string;
  organization: string;
  formData: ProductionParams;
  tasks: ScheduleTask[];
  technicianNotes: string;
}

interface CallSheetRow {
  timeRange: string;
  track: 'Licht' | 'Geluid' | 'Licht & Geluid';
  activity: string;
  duration: string;
  rowKind: 'show' | 'break' | 'normal';
  startMs: number;
  endMs: number;
}

interface DayGroup {
  isoDate: string;
  label: string;
  rows: CallSheetRow[];
}

function formatDurationDutch(minutes: number): string {
  const safeMins = Math.max(0, Math.round(minutes));
  if (safeMins < 60) {
    return `${safeMins} min`;
  }
  const hours = Math.floor(safeMins / 60);
  const rem = safeMins % 60;
  return rem === 0 ? `${hours}u` : `${hours}u ${rem} min`;
}

function formatDutchFullDate(date: Date): string {
  const formatted = date.toLocaleDateString('nl-BE', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
  return formatted.charAt(0).toUpperCase() + formatted.slice(1);
}

function formatExportDate(date: Date): string {
  const dd = String(date.getDate()).padStart(2, '0');
  const mm = String(date.getMonth() + 1).padStart(2, '0');
  const yyyy = date.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

function classifyRowKind(task: ScheduleTask): 'show' | 'break' | 'normal' {
  const lower = task.name.toLowerCase();
  if (task.isBreak || lower.startsWith('pauze')) {
    return 'break';
  }
  if (
    lower.includes('voorstelling') ||
    lower.includes('generale repetitie') ||
    lower.includes('generale')
  ) {
    return 'show';
  }
  return 'normal';
}

function buildDayGroups(tasks: ScheduleTask[]): DayGroup[] {
  const byDay = new Map<string, { dateObj: Date; tasks: ScheduleTask[] }>();

  for (const task of tasks) {
    const isoDate = format(task.start, 'yyyy-MM-dd');
    const existing = byDay.get(isoDate);
    if (existing) {
      existing.tasks.push(task);
    } else {
      byDay.set(isoDate, { dateObj: task.start, tasks: [task] });
    }
  }

  const sortedDates = Array.from(byDay.keys()).sort();
  const trackOrder: Record<CallSheetRow['track'], number> = {
    'Licht & Geluid': 0,
    Licht: 1,
    Geluid: 2,
  };

  return sortedDates.map((isoDate) => {
    const entry = byDay.get(isoDate)!;

    // Merge identical simultaneous Licht + Geluid tasks into a single "Licht & Geluid" row
    const mergedMap = new Map<
      string,
      {
        task: ScheduleTask;
        hasLicht: boolean;
        hasGeluid: boolean;
        isBeide: boolean;
      }
    >();

    for (const task of entry.tasks) {
      const key = `${task.start.getTime()}|${task.end.getTime()}|${task.name.trim()}|${Boolean(task.isBreak)}`;
      const existing = mergedMap.get(key);
      if (existing) {
        if (task.technician === 'Licht') existing.hasLicht = true;
        if (task.technician === 'Geluid') existing.hasGeluid = true;
        if (task.technician === 'Beide') existing.isBeide = true;
      } else {
        mergedMap.set(key, {
          task,
          hasLicht: task.technician === 'Licht',
          hasGeluid: task.technician === 'Geluid',
          isBeide: task.technician === 'Beide',
        });
      }
    }

    const rows: CallSheetRow[] = Array.from(mergedMap.values()).map((item) => {
      let track: CallSheetRow['track'];
      if (item.isBeide || (item.hasLicht && item.hasGeluid)) {
        track = 'Licht & Geluid';
      } else if (item.hasLicht) {
        track = 'Licht';
      } else {
        track = 'Geluid';
      }

      return {
        timeRange: `${format(item.task.start, 'HH:mm')} - ${format(item.task.end, 'HH:mm')}`,
        track,
        activity: item.task.name,
        duration: formatDurationDutch(item.task.durationMinutes),
        rowKind: classifyRowKind(item.task),
        startMs: item.task.start.getTime(),
        endMs: item.task.end.getTime(),
      };
    });

    rows.sort(
      (a, b) =>
        a.startMs - b.startMs ||
        a.endMs - b.endMs ||
        trackOrder[a.track] - trackOrder[b.track]
    );

    return {
      isoDate,
      label: formatDutchFullDate(entry.dateObj),
      rows,
    };
  });
}

function buildRehearsalsSummary(formData: ProductionParams): string {
  const items: string[] = [];
  if (formData.hasDressRehearsal) {
    items.push(
      formData.dressRehearsalDate
        ? `Generale repetitie (${formatDutchDate(formData.dressRehearsalDate)})`
        : 'Generale repetitie'
    );
  }
  if (formData.hasExtraRehearsal) {
    const label = formData.extraRehearsalName?.trim() || 'Extra repetitie';
    items.push(
      formData.extraRehearsalDate
        ? `${label} (${formatDutchDate(formData.extraRehearsalDate)})`
        : label
    );
  }
  if (formData.hasFixedSoundcheck) {
    items.push(
      formData.soundcheckDate
        ? `Vaste soundcheck (${formatDutchDate(formData.soundcheckDate)})`
        : 'Vaste soundcheck'
    );
  }
  return items.length > 0 ? items.join(' · ') : 'Automatisch ingepland';
}

function buildSafeFileName(title: string, status: ProjectStatus): string {
  const cleanTitle = (title || 'Planning')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
  const statusTag = status === 'goedgekeurd' ? 'GOEDGEKEURD' : 'CONCEPT';
  return `CC_De_Werft_${cleanTitle || 'Planning'}_${statusTag}.pdf`;
}

export async function exportSchedulePdf(payload: PdfExportPayload): Promise<void> {
  const [{ jsPDF }, { autoTable }] = await Promise.all([
    import('jspdf'),
    import('jspdf-autotable'),
  ]);

  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth(); // 210
  const pageHeight = doc.internal.pageSize.getHeight(); // 297
  const marginX = 15;
  const contentWidth = pageWidth - marginX * 2; // 180
  const footerDividerY = pageHeight - 20; // 277
  const maxContentY = footerDividerY - 5; // 272

  const getLastFinalY = (fallback: number): number => {
    const withTable = doc as unknown as {
      lastAutoTable?: { finalY?: number };
    };
    return withTable.lastAutoTable?.finalY ?? fallback;
  };

  // =========================================================
  // HEADER (Page 1)
  // =========================================================
  doc.setFillColor(30, 58, 138); // Deep navy blue accent bar
  doc.rect(marginX, 11, contentWidth, 1.8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(14.5);
  doc.setTextColor(15, 23, 42);
  doc.text('TECHNISCH TIJDSCHEMA & PRODUCTIEFICHE', marginX, 20.5);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.setTextColor(29, 78, 216);
  doc.text('CC De Werft — Zaaltechniek', marginX, 26.2);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Gegenereerd op: ${formatExportDate(new Date())}`, marginX, 31.2);

  // Status badge (top right)
  const isApproved = payload.status === 'goedgekeurd';
  const badgeText = isApproved ? 'GOEDGEKEURD' : 'CONCEPT';
  const badgeWidth = isApproved ? 36 : 27;
  const badgeHeight = 8.5;
  const badgeX = pageWidth - marginX - badgeWidth;
  const badgeY = 16;

  if (isApproved) {
    doc.setFillColor(236, 253, 245); // emerald-50
    doc.setDrawColor(5, 150, 105); // emerald-600
    doc.setTextColor(4, 120, 87); // emerald-700
  } else {
    doc.setFillColor(255, 251, 235); // amber-50
    doc.setDrawColor(217, 119, 6); // amber-600
    doc.setTextColor(180, 83, 9); // amber-700
  }
  doc.setLineWidth(0.5);
  doc.roundedRect(badgeX, badgeY, badgeWidth, badgeHeight, 1.5, 1.5, 'FD');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.text(badgeText, badgeX + badgeWidth / 2, badgeY + 5.6, {
    align: 'center',
  });

  // Header bottom rule
  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.35);
  doc.line(marginX, 35.5, pageWidth - marginX, 35.5);

  let currentY = 42.5;

  // =========================================================
  // SECTION 1: PRODUCTIEGEGEVENS (Summary Box)
  // =========================================================
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text('1. PRODUCTIEGEGEVENS', marginX, currentY);
  currentY += 3;

  const ownerParts: string[] = [];
  if (payload.organization.trim()) {
    ownerParts.push(payload.organization.trim());
  }
  if (payload.userName.trim()) {
    ownerParts.push(payload.userName.trim());
  }
  let ownerLine = ownerParts.join(' — ');
  if (payload.userEmail.trim()) {
    ownerLine = ownerLine
      ? `${ownerLine}\n(${payload.userEmail.trim()})`
      : payload.userEmail.trim();
  }
  if (!ownerLine) {
    ownerLine = 'Onbekend';
  }

  const firstShowIso = getFirstShowDate(payload.formData);
  const firstShowText = firstShowIso ? ` (1e: ${formatDutchDate(firstShowIso)})` : '';
  const showCountText = `${payload.formData.showCount} voorstelling${
    payload.formData.showCount === 1 ? '' : 'en'
  }${firstShowText}`;

  const scenesText = payload.formData.isMusical
    ? `${payload.formData.scenesCount} nummers · ${payload.formData.musicalScenesCount} musicalscènes`
    : `${payload.formData.scenesCount} nummers / scènes`;

  const micsText = payload.formData.isMusical
    ? `${payload.formData.micsCount} microfoons / headsets`
    : 'Standaard (geen extra headsets)';

  autoTable(doc, {
    startY: currentY,
    margin: { left: marginX, right: marginX, bottom: 26 },
    theme: 'grid',
    styles: {
      font: 'helvetica',
      fontSize: 8.5,
      cellPadding: { top: 2.6, right: 3, bottom: 2.6, left: 3 },
      lineColor: [203, 213, 225],
      lineWidth: 0.25,
      textColor: [15, 23, 42],
      valign: 'top',
    },
    columnStyles: {
      0: {
        cellWidth: 34,
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
      },
      1: { cellWidth: 56, fillColor: [255, 255, 255] },
      2: {
        cellWidth: 36,
        fontStyle: 'bold',
        fillColor: [241, 245, 249],
        textColor: [51, 65, 85],
      },
      3: { cellWidth: 54, fillColor: [255, 255, 255] },
    },
    body: [
      [
        'Projectnaam',
        payload.title || 'Naamloos project',
        'Type productie',
        payload.formData.isMusical ? 'Musical' : 'Standaard',
      ],
      ['Organisatie / Huurder', ownerLine, 'Voorstellingen', showCountText],
      [
        'Nummers / scènes',
        scenesText,
        'Podiumoppervlakte',
        `${payload.formData.stageSize} m²`,
      ],
      [
        'Microfoons',
        micsText,
        'Repetities & soundcheck',
        buildRehearsalsSummary(payload.formData),
      ],
    ],
  });

  currentY = getLastFinalY(currentY + 34) + 9;

  // =========================================================
  // SECTION 2: GEDETAILLEERD DAGSCHEMA (Call-sheet)
  // =========================================================
  if (currentY > maxContentY - 35) {
    doc.addPage();
    currentY = 18;
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(30, 41, 59);
  doc.text('2. GEDETAILLEERD DAGSCHEMA (CALL-SHEET)', marginX, currentY);
  currentY += 4.5;

  const dayGroups = buildDayGroups(payload.tasks);

  if (dayGroups.length === 0) {
    doc.setFont('helvetica', 'italic');
    doc.setFontSize(9);
    doc.setTextColor(100, 116, 139);
    doc.text('Er zijn nog geen taken opgenomen in dit tijdschema.', marginX, currentY + 3);
    currentY += 10;
  } else {
    for (const group of dayGroups) {
      // Prevent orphan day banner at bottom of a page (need banner + header + at least 2 rows)
      if (currentY > maxContentY - 30) {
        doc.addPage();
        currentY = 18;
      }

      // Day header banner
      doc.setFillColor(30, 41, 59); // slate-800
      doc.rect(marginX, currentY, contentWidth, 7.2, 'F');
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(9.5);
      doc.setTextColor(255, 255, 255);
      doc.text(group.label, marginX + 3.2, currentY + 4.9);

      const tableStartY = currentY + 7.2;

      autoTable(doc, {
        startY: tableStartY,
        margin: { left: marginX, right: marginX, top: 18, bottom: 26 },
        rowPageBreak: 'avoid',
        showHead: 'everyPage',
        theme: 'grid',
        head: [['Tijdstip', 'Technicus / Spoor', 'Activiteit / Taak', 'Duur']],
        body: group.rows.map((row) => [
          row.timeRange,
          row.track,
          row.activity,
          row.duration,
        ]),
        headStyles: {
          fillColor: [241, 245, 249],
          textColor: [51, 65, 85],
          fontStyle: 'bold',
          fontSize: 8.5,
          lineColor: [203, 213, 225],
          lineWidth: 0.25,
          cellPadding: { top: 2.4, right: 3, bottom: 2.4, left: 3 },
        },
        styles: {
          font: 'helvetica',
          fontSize: 8.5,
          lineColor: [226, 232, 240],
          lineWidth: 0.22,
          cellPadding: { top: 2.5, right: 3, bottom: 2.5, left: 3 },
          textColor: [15, 23, 42],
          valign: 'middle',
        },
        alternateRowStyles: {
          fillColor: [248, 250, 252],
        },
        columnStyles: {
          0: { cellWidth: 29, fontStyle: 'bold' },
          1: { cellWidth: 33 },
          2: { cellWidth: 96 },
          3: { cellWidth: 22, halign: 'right' },
        },
        didParseCell: (data) => {
          if (data.section === 'head' && data.column.index === 3) {
            data.cell.styles.halign = 'right';
            return;
          }
          if (data.section !== 'body') return;

          const rowMeta = group.rows[data.row.index];
          if (!rowMeta) return;

          if (rowMeta.rowKind === 'show') {
            data.cell.styles.fillColor = [236, 253, 245]; // emerald-50
            data.cell.styles.textColor = [6, 95, 70]; // emerald-800
            data.cell.styles.fontStyle = 'bold';
          } else if (rowMeta.rowKind === 'break') {
            data.cell.styles.fillColor = [241, 245, 249]; // slate-100
            data.cell.styles.textColor = [100, 116, 139]; // slate-500
            data.cell.styles.fontStyle = 'italic';
          } else if (data.column.index === 1) {
            if (rowMeta.track === 'Licht') {
              data.cell.styles.textColor = [146, 64, 14]; // amber-800
              data.cell.styles.fontStyle = 'bold';
            } else if (rowMeta.track === 'Geluid') {
              data.cell.styles.textColor = [29, 78, 216]; // blue-700
              data.cell.styles.fontStyle = 'bold';
            } else {
              data.cell.styles.textColor = [51, 65, 85]; // slate-700
              data.cell.styles.fontStyle = 'bold';
            }
          }
        },
      });

      currentY = getLastFinalY(tableStartY + 15) + 6.5;
    }
  }

  // =========================================================
  // SECTION 3: OPMERKINGEN TECHNISCHE PLOEG (If non-empty)
  // =========================================================
  const trimmedNotes = payload.technicianNotes.trim();
  if (trimmedNotes.length > 0) {
    currentY += 2;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const wrappedNotes = doc.splitTextToSize(trimmedNotes, contentWidth - 10) as string[];
    const lineHeight = 4.6;
    const boxPaddingY = 4;
    const neededFirstHeight = 10 + Math.min(wrappedNotes.length, 4) * lineHeight + boxPaddingY * 2;

    if (currentY + neededFirstHeight > maxContentY) {
      doc.addPage();
      currentY = 18;
    }

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    doc.text('3. OPMERKINGEN TECHNISCHE PLOEG', marginX, currentY);
    currentY += 3.5;

    // Render notes in page-safe chunks so even very long agreements never overflow the footer
    let lineIdx = 0;
    while (lineIdx < wrappedNotes.length) {
      const availableHeight = maxContentY - currentY - boxPaddingY * 2;
      const linesThatFit = Math.max(1, Math.floor(availableHeight / lineHeight));
      const chunk = wrappedNotes.slice(lineIdx, lineIdx + linesThatFit);
      const boxHeight = chunk.length * lineHeight + boxPaddingY * 2;

      doc.setFillColor(248, 250, 252); // slate-50
      doc.setDrawColor(148, 163, 184); // slate-400
      doc.setLineWidth(0.3);
      doc.roundedRect(marginX, currentY, contentWidth, boxHeight, 1.5, 1.5, 'FD');

      // Left accent bar
      doc.setFillColor(37, 99, 235); // blue-600
      doc.rect(marginX, currentY, 1.4, boxHeight, 'F');

      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
      doc.setTextColor(30, 41, 59);
      chunk.forEach((line, i) => {
        doc.text(line, marginX + 5.5, currentY + boxPaddingY + 3.2 + i * lineHeight);
      });

      currentY += boxHeight + 5;
      lineIdx += chunk.length;

      if (lineIdx < wrappedNotes.length) {
        doc.addPage();
        currentY = 18;
      }
    }
  }

  // =========================================================
  // SIGNATURE BLOCK (Contract Attachment)
  // =========================================================
  const signatureHeight = 26;
  if (currentY + signatureHeight > maxContentY) {
    doc.addPage();
    currentY = 22;
  } else {
    currentY += 5;
  }

  doc.setDrawColor(203, 213, 225);
  doc.setLineWidth(0.3);
  doc.line(marginX, currentY, pageWidth - marginX, currentY);
  currentY += 7;

  const colGap = 12;
  const colWidth = (contentWidth - colGap) / 2;
  const leftColX = marginX;
  const rightColX = marginX + colWidth + colGap;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(30, 41, 59);
  doc.text('Voor akkoord huurder:', leftColX, currentY);
  doc.text('Voor akkoord CC De Werft:', rightColX, currentY);

  const lineY = currentY + 11;
  doc.setDrawColor(100, 116, 139);
  doc.setLineWidth(0.35);
  doc.line(leftColX, lineY, leftColX + colWidth, lineY);
  doc.line(rightColX, lineY, rightColX + colWidth, lineY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text('Naam, datum & handtekening', leftColX, lineY + 4);
  doc.text('Naam, datum & handtekening', rightColX, lineY + 4);

  // =========================================================
  // FOOTER (On Every Page)
  // =========================================================
  const totalPages = doc.getNumberOfPages();
  const clauseText =
    'De uiteindelijke beslissingsbevoegdheid op technisch vlak ligt bij de zaaltechnicus. Deze planning vormt een bindende richtlijn voor het verhuurcontract.';

  for (let page = 1; page <= totalPages; page++) {
    doc.setPage(page);

    doc.setDrawColor(203, 213, 225);
    doc.setLineWidth(0.3);
    doc.line(marginX, footerDividerY, pageWidth - marginX, footerDividerY);

    doc.setFont('helvetica', 'italic');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    const wrappedClause = doc.splitTextToSize(clauseText, contentWidth - 28) as string[];
    wrappedClause.forEach((line, idx) => {
      doc.text(line, marginX, footerDividerY + 4.5 + idx * 3.4);
    });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Pagina ${page} van ${totalPages}`,
      pageWidth - marginX,
      footerDividerY + 5,
      { align: 'right' }
    );
  }

  doc.save(buildSafeFileName(payload.title, payload.status));
}
