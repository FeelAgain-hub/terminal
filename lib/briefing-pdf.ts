'use client';

export async function exportBriefingToPdf(markdown: string): Promise<string> {
  const { jsPDF } = await import('jspdf');
  const doc = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 18;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 20;

  // Normalize characters outside WinAnsi Helvetica range so PDF glyphs stay crisp
  const sanitizePdfText = (input: string) =>
    input
      .replace(/\u2014|\u2013/g, '-')
      .replace(/\u2022/g, '*')
      .replace(/\u20AC/g, 'EUR ')
      .replace(/\u2192/g, '->')
      .replace(/[^\x20-\x7E\xA0-\xFF]/g, '');

  const lines = markdown.split(/\r?\n/);
  const generatedDate = new Date().toISOString().slice(0, 10);

  // Executive dark header band on Page 1
  doc.setFillColor(5, 10, 21); // #050A15
  doc.rect(0, 0, pageWidth, 34, 'F');
  doc.setFillColor(212, 160, 23); // #D4A017 gold rule
  doc.rect(0, 34, pageWidth, 1.2, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.setTextColor(212, 160, 23);
  doc.text('EXECUTIVE BANKING BRIEFING  |  DASHBOARD.FEELAGAIN.ME  |  FEELAGAIN.ME', marginX, 13);

  let titleLine = 'FEEL Again - Executive Banking Briefing';
  const bodyLines: string[] = [];
  let foundH1 = false;
  for (const raw of lines) {
    const trimmed = raw.trim();
    if (!foundH1 && trimmed.startsWith('# ')) {
      titleLine = sanitizePdfText(trimmed.slice(2).trim());
      foundH1 = true;
      continue;
    }
    bodyLines.push(raw);
  }

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.setTextColor(255, 255, 255);
  doc.text(titleLine, marginX, 23);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated: ${generatedDate}  |  Institutional Verification Standard`, marginX, 29.5);

  let y = 45;

  const ensureSpace = (neededMm: number) => {
    if (y + neededMm > bottomLimit) {
      doc.addPage();
      y = 20;
    }
  };

  for (const rawLine of bodyLines) {
    const trimmed = sanitizePdfText(rawLine.trim());

    if (!trimmed) {
      y += 3;
      continue;
    }

    // Section heading (## ...)
    if (trimmed.startsWith('## ')) {
      ensureSpace(14);
      y += 3;
      const heading = trimmed.slice(3).trim();
      doc.setDrawColor(203, 213, 225);
      doc.setLineWidth(0.3);
      doc.line(marginX, y, pageWidth - marginX, y);
      y += 6;

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(12);
      doc.setTextColor(15, 43, 70); // #0F2B46
      doc.text(heading.toUpperCase(), marginX, y);
      y += 6.5;
      continue;
    }

    // Bullet item (- ...)
    if (trimmed.startsWith('- ')) {
      const bulletText = trimmed.slice(2).trim();
      const colonIndex = bulletText.indexOf(':');
      const wrapped = doc.splitTextToSize(bulletText, contentWidth - 6);
      ensureSpace(wrapped.length * 5.2 + 2);

      doc.setFillColor(212, 160, 23);
      doc.circle(marginX + 1.5, y - 1.2, 0.8, 'F');

      if (colonIndex > 0 && colonIndex < 46 && wrapped.length === 1) {
        const label = bulletText.slice(0, colonIndex + 1);
        const rest = bulletText.slice(colonIndex + 1);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.8);
        doc.setTextColor(15, 23, 42);
        doc.text(label, marginX + 5, y);
        const labelWidth = doc.getTextWidth(label);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(51, 65, 85);
        doc.text(rest, marginX + 5 + labelWidth, y);
        y += 5.5;
      } else {
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.8);
        doc.setTextColor(30, 41, 59);
        doc.text(wrapped, marginX + 5, y);
        y += wrapped.length * 5.1 + 1.5;
      }
      continue;
    }

    // Numbered mandate (1. ..., 2. ..., 3. ...)
    const numMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
    if (numMatch) {
      const prefix = numMatch[1];
      const rest = numMatch[2];
      const wrapped = doc.splitTextToSize(rest, contentWidth - 8);
      ensureSpace(wrapped.length * 5.2 + 3);

      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.setTextColor(15, 43, 70);
      doc.text(prefix, marginX, y);

      doc.setFont('helvetica', 'normal');
      doc.setTextColor(30, 41, 59);
      doc.text(wrapped, marginX + 7, y);
      y += wrapped.length * 5.2 + 2.5;
      continue;
    }

    // Key: Value metadata line or regular paragraph
    const kvMatch = trimmed.match(/^(Source Telemetry|Consortium Portal|Baseline Facts|Conservative Assumptions|Active Simulator Snapshot):\s*(.*)$/);
    if (kvMatch) {
      const label = `${kvMatch[1]}: `;
      const bodyText = kvMatch[2];
      const fullWrapped = doc.splitTextToSize(`${label}${bodyText}`, contentWidth);
      ensureSpace(fullWrapped.length * 5.2 + 3);

      // Subtle shaded callout block for critical provenance / assumptions
      const isCallout = kvMatch[1] === 'Baseline Facts' || kvMatch[1] === 'Conservative Assumptions';
      if (isCallout) {
        const boxHeight = fullWrapped.length * 5.1 + 5;
        doc.setFillColor(248, 250, 252);
        doc.setDrawColor(226, 232, 240);
        doc.roundedRect(marginX, y - 4, contentWidth, boxHeight, 1.5, 1.5, 'FD');
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(9.6);
        doc.setTextColor(30, 41, 59);
        doc.text(fullWrapped, marginX + 3, y + 0.5);
        y += boxHeight + 2.5;
      } else {
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9.6);
        doc.setTextColor(15, 43, 70);
        doc.text(fullWrapped, marginX, y);
        y += fullWrapped.length * 5.1 + 1.5;
      }
      continue;
    }

    // Standard prose paragraph
    const wrapped = doc.splitTextToSize(trimmed, contentWidth);
    ensureSpace(wrapped.length * 5.2 + 2);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.8);
    doc.setTextColor(51, 65, 85);
    doc.text(wrapped, marginX, y);
    y += wrapped.length * 5.2 + 2;
  }

  // Page numbers & institutional footer across all pages
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.line(marginX, pageHeight - 13, pageWidth - marginX, pageHeight - 13);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(100, 116, 139);
    doc.text('FEEL Again Consortium  |  dashboard.feelagain.me  |  feelagain.me', marginX, pageHeight - 8);
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 8, { align: 'right' });
  }

  const filename = `FEEL-Again-Executive-Banking-Briefing-${generatedDate}.pdf`;
  doc.save(filename);
  return filename;
}
