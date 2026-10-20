import type { TailoredCv } from "./cv-types";
import { LABELS, detectLanguage } from "./cv-pdf";

export async function downloadCvDocx(cv: TailoredCv, fileName = "cv-tailored.docx") {
  const { Document, Packer, Paragraph, TextRun, BorderStyle, AlignmentType } = await import("docx");
  const language = detectLanguage(cv);
  const L = LABELS[language];
  const rtl = language === "ar";
  const sep = rtl ? "، " : ", ";
  const align = rtl ? AlignmentType.RIGHT : AlignmentType.LEFT;

  const p = (runs: InstanceType<typeof TextRun>[], extra: Record<string, unknown> = {}) =>
    new Paragraph({ children: runs, bidirectional: rtl, alignment: align, spacing: { after: 60 }, ...extra });
  const t = (text: string, o: Record<string, unknown> = {}) => new TextRun({ text, rightToLeft: rtl, ...o });
  const heading = (title: string) =>
    p([t(title.toUpperCase(), { bold: true, size: 22 })], {
      spacing: { before: 240, after: 100 },
      border: { bottom: { style: BorderStyle.SINGLE, size: 6, color: "777777", space: 2 } },
    });
  const bullet = (text: string) => p([t(text)], { bullet: { level: 0 } });

  const body: InstanceType<typeof Paragraph>[] = [p([t(cv.name || "CV", { bold: true, size: 36 })])];
  if (cv.headline) body.push(p([t(cv.headline, { size: 22 })]));
  const contact = [cv.contact.email, cv.contact.phone, cv.contact.location, cv.contact.linkedin, cv.contact.portfolio]
    .filter(Boolean)
    .join(" | ");
  if (contact) body.push(p([t(contact, { size: 18, color: "444444" })]));

  if (cv.summary) body.push(heading(L.summary), p([t(cv.summary)]));
  if (cv.experiences.length) {
    body.push(heading(L.work));
    cv.experiences.forEach((e) => {
      body.push(p([t(`${e.position} — ${e.company}`, { bold: true })], { spacing: { before: 120, after: 20 } }));
      if (e.period) body.push(p([t(e.period, { size: 18, color: "444444" })]));
      e.bullets.forEach((b) => body.push(bullet(b)));
    });
  }
  if (cv.education.length) {
    body.push(heading(L.edu));
    cv.education.forEach((e) => {
      body.push(
        p([t(`${e.degree}${e.degree && e.institution ? " — " : ""}${e.institution}`, { bold: true })], {
          spacing: { before: 120, after: 20 },
        }),
      );
      if (e.period) body.push(p([t(e.period, { size: 18, color: "444444" })]));
      if (e.details) body.push(p([t(e.details)]));
    });
  }
  if (cv.hard_skills.length || cv.soft_skills.length) {
    body.push(heading(L.skills));
    if (cv.hard_skills.length) body.push(p([t(`${L.hard}: `, { bold: true }), t(cv.hard_skills.join(sep))]));
    if (cv.soft_skills.length) body.push(p([t(`${L.soft}: `, { bold: true }), t(cv.soft_skills.join(sep))]));
  }
  if (cv.certifications.length) {
    body.push(heading(L.certs));
    cv.certifications.forEach((c) => body.push(bullet(`${c.name}${c.detail ? ` — ${c.detail}` : ""}`)));
  }

  const doc = new Document({
    styles: { default: { document: { run: { font: "Arial", size: 21 } } } },
    sections: [
      {
        properties: { page: { size: { width: 11906, height: 16838 }, margin: { top: 900, bottom: 900, left: 1000, right: 1000 } } },
        children: body,
      },
    ],
  });
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
