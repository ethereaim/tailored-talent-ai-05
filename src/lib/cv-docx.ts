import {
  formatContactItems,
  HARVARD_LABELS,
  normalizeHarvardCv,
  type TailoredCv,
} from "./cv-types";

// US Letter width (12240 twips) minus left/right margins (2 * 792 = 1584 twips) = 10656 twips
const PAGE_WIDTH = 12240;
const PAGE_HEIGHT = 15840;
const PAGE_MARGIN = 792; // 0.55 inch
const RIGHT_TAB_POS = PAGE_WIDTH - PAGE_MARGIN * 2;

export async function downloadCvDocx(rawCv: TailoredCv, fileName = "cv-tailored.docx") {
  const { AlignmentType, BorderStyle, Document, Packer, Paragraph, TabStopType, TextRun } =
    await import("docx");

  const cv = normalizeHarvardCv(rawCv);
  const language = cv.language;
  const L = HARVARD_LABELS[language];
  const rtl = language === "ar";
  const sep = rtl ? "، " : ", ";
  const align = rtl ? AlignmentType.RIGHT : AlignmentType.LEFT;
  const tabType = rtl ? TabStopType.END : TabStopType.RIGHT;

  const t = (text: string, opts: Record<string, unknown> = {}) =>
    new TextRun({
      text,
      font: "Times New Roman",
      size: 21, // 10.5pt
      color: "000000",
      rightToLeft: rtl,
      ...opts,
    });

  const p = (runs: InstanceType<typeof TextRun>[], extra: Record<string, unknown> = {}) =>
    new Paragraph({
      children: runs,
      bidirectional: rtl,
      alignment: align,
      spacing: { after: 40, line: 264 }, // ~1.1x tight Harvard spacing
      ...extra,
    });

  const splitRow = (
    leftRuns: InstanceType<typeof TextRun>[],
    rightText: string,
    extra: Record<string, unknown> = {},
  ) => {
    const runs = [...leftRuns];
    if (rightText.trim()) {
      runs.push(t("\t"), t(rightText.trim()));
    }
    return p(runs, {
      tabStops: [{ type: tabType, position: RIGHT_TAB_POS }],
      ...extra,
    });
  };

  const heading = (title: string) =>
    p([t(title, { bold: true, size: 21 })], {
      spacing: { before: 140, after: 60 },
      border: {
        bottom: {
          style: BorderStyle.SINGLE,
          size: 6,
          color: "000000",
          space: 2,
        },
      },
    });

  const bullet = (text: string) =>
    p([t(text)], {
      bullet: { level: 0 },
      spacing: { after: 30, line: 264 },
    });

  const body: InstanceType<typeof Paragraph>[] = [];

  // Header: centered name + centered contact with bullet separators
  body.push(
    p([t(cv.name || "CV", { bold: true, size: 29 })], {
      alignment: AlignmentType.CENTER,
      spacing: { after: 30 },
    }),
  );

  const contactItems = formatContactItems(cv.contact);
  if (contactItems.length > 0) {
    body.push(
      p([t(contactItems.join(" • "), { size: 19 })], {
        alignment: AlignmentType.CENTER,
        spacing: { after: 80 },
      }),
    );
  }

  // Legacy summary fallback for older saved CVs
  if (cv.legacySummary) {
    body.push(heading(L.summaryLegacy), p([t(cv.legacySummary)], { spacing: { after: 60 } }));
  }

  // Education
  if (cv.education.length > 0) {
    body.push(heading(L.education));
    cv.education.forEach((ed) => {
      body.push(
        splitRow([t(ed.institution, { bold: true })], ed.location ?? "", {
          spacing: { before: 60, after: 10 },
        }),
      );

      const degreeRuns: InstanceType<typeof TextRun>[] = [];
      if (ed.degree) degreeRuns.push(t(ed.degree, { italics: true }));
      if (ed.gpa) {
        degreeRuns.push(t(`${ed.degree ? ". " : ""}${L.gpa}: ${ed.gpa}`));
      }
      if (degreeRuns.length > 0 || ed.period) {
        body.push(
          splitRow(degreeRuns, ed.period ?? "", {
            spacing: { after: 20 },
          }),
        );
      }

      if (ed.coursework) {
        body.push(
          p([t(`${L.coursework}: `, { bold: true }), t(ed.coursework)], { spacing: { after: 20 } }),
        );
      }
      if (ed.thesis) {
        body.push(
          p([t(`${L.thesis}: `, { bold: true }), t(ed.thesis)], { spacing: { after: 20 } }),
        );
      }
      if (ed.awards) {
        body.push(
          p([t(`${L.awards}: `, { bold: true }), t(ed.awards)], { spacing: { after: 20 } }),
        );
      }
      if (!ed.coursework && !ed.thesis && !ed.awards && ed.details) {
        body.push(p([t(ed.details)], { spacing: { after: 20 } }));
      }
    });
  }

  // Technical Skills directly under Education for tech roles
  const si = cv.skills_interests;
  if (si.technical_after_education && si.technical.length > 0) {
    body.push(heading(L.technicalSkills));
    body.push(p([t(`${L.technical}: `, { bold: true }), t(si.technical.join(sep))]));
  }

  // Dynamic Experience & Harvard Category Sections
  cv.sections.forEach((sec) => {
    const title = sec.title || L.sections[sec.kind];
    body.push(heading(title));

    sec.items.forEach((item) => {
      body.push(
        splitRow([t(item.organization, { bold: true })], item.location ?? "", {
          spacing: { before: 60, after: 10 },
        }),
      );

      if (item.role || item.period) {
        body.push(
          splitRow([t(item.role, { italics: true })], item.period ?? "", {
            spacing: { after: 25 },
          }),
        );
      }

      if (cv.format === "paragraph") {
        if (item.paragraph) {
          body.push(p([t(item.paragraph)], { spacing: { after: 60, line: 264 } }));
        }
      } else {
        item.bullets.forEach((b) => body.push(bullet(b)));
      }
    });
  });

  // Skills & Interests
  const skillRows: [string, string[]][] = [];
  if (!si.technical_after_education && si.technical.length > 0) {
    skillRows.push([L.technical, si.technical]);
  }
  if (si.language.length > 0) skillRows.push([L.language, si.language]);
  if (si.laboratory.length > 0) skillRows.push([L.laboratory, si.laboratory]);
  if (si.certifications.length > 0) skillRows.push([L.certifications, si.certifications]);
  if (si.interests.length > 0) skillRows.push([L.interests, si.interests]);

  if (skillRows.length > 0) {
    body.push(heading(L.skillsInterests));
    skillRows.forEach(([label, vals], idx) => {
      body.push(
        p([t(`${label}: `, { bold: true }), t(vals.join(sep))], {
          spacing: { after: idx === skillRows.length - 1 ? 0 : 30 },
        }),
      );
    });
  }

  const doc = new Document({
    styles: {
      default: {
        document: {
          run: {
            font: "Times New Roman",
            size: 21,
            color: "000000",
          },
        },
      },
    },
    sections: [
      {
        properties: {
          page: {
            size: { width: PAGE_WIDTH, height: PAGE_HEIGHT },
            margin: {
              top: PAGE_MARGIN,
              bottom: PAGE_MARGIN,
              left: PAGE_MARGIN,
              right: PAGE_MARGIN,
            },
          },
        },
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
