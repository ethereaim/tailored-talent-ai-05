import {
  detectCvLanguage,
  formatContactItems,
  HARVARD_LABELS,
  normalizeHarvardCv,
  type CvLanguage,
  type TailoredCv,
} from "./cv-types";

export { detectCvLanguage as detectLanguage };

const esc = (t: string) => t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function buildHarvardPrintHtml(rawCv: TailoredCv, docTitle?: string): string {
  const cv = normalizeHarvardCv(rawCv);
  const language: CvLanguage = cv.language;
  const L = HARVARD_LABELS[language];
  const rtl = language === "ar";
  const sep = rtl ? "، " : ", ";

  const contactItems = formatContactItems(cv.contact);
  const contactHtml = contactItems.map((c) => `<span dir="auto">${esc(c)}</span>`).join(" &bull; ");

  const sec = (title: string, body: string) =>
    body ? `<section class="sec"><h2>${esc(title)}</h2>${body}</section>` : "";

  const eduHtml = cv.education
    .map((ed) => {
      const degreeWithGpa = [
        ed.degree ? `<i>${esc(ed.degree)}</i>` : "",
        ed.gpa ? `${esc(L.gpa)}: ${esc(ed.gpa)}` : "",
      ]
        .filter(Boolean)
        .join(". ");

      const metaLines: string[] = [];
      if (ed.coursework) {
        metaLines.push(
          `<div class="meta-line"><b>${esc(L.coursework)}:</b> ${esc(ed.coursework)}</div>`,
        );
      }
      if (ed.thesis) {
        metaLines.push(`<div class="meta-line"><b>${esc(L.thesis)}:</b> ${esc(ed.thesis)}</div>`);
      }
      if (ed.awards) {
        metaLines.push(`<div class="meta-line"><b>${esc(L.awards)}:</b> ${esc(ed.awards)}</div>`);
      }
      if (!ed.coursework && !ed.thesis && !ed.awards && ed.details) {
        metaLines.push(`<div class="meta-line">${esc(ed.details)}</div>`);
      }

      return `<div class="entry">
        <div class="split-row">
          <span class="left"><b>${esc(ed.institution)}</b></span>
          ${ed.location ? `<span class="right">${esc(ed.location)}</span>` : ""}
        </div>
        ${
          degreeWithGpa || ed.period
            ? `<div class="split-row">
                <span class="left">${degreeWithGpa}</span>
                ${ed.period ? `<span class="right">${esc(ed.period)}</span>` : ""}
              </div>`
            : ""
        }
        ${metaLines.join("")}
      </div>`;
    })
    .join("");

  const si = cv.skills_interests;
  const skillRow = (label: string, values: string[]) =>
    values.length
      ? `<div class="skill-row"><b>${esc(label)}:</b> ${esc(values.join(sep))}</div>`
      : "";

  const topTechnicalHtml =
    si.technical_after_education && si.technical.length
      ? sec(
          L.technicalSkills,
          `<div class="skills-block">${skillRow(L.technical, si.technical)}</div>`,
        )
      : "";

  const sectionsHtml = cv.sections
    .map((s) => {
      const title = s.title || L.sections[s.kind];
      const body = s.items
        .map((item) => {
          const contentHtml =
            cv.format === "paragraph"
              ? item.paragraph
                ? `<p class="para">${esc(item.paragraph)}</p>`
                : ""
              : item.bullets.length
                ? `<ul>${item.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>`
                : "";

          return `<div class="entry">
            <div class="split-row">
              <span class="left"><b>${esc(item.organization)}</b></span>
              ${item.location ? `<span class="right">${esc(item.location)}</span>` : ""}
            </div>
            ${
              item.role || item.period
                ? `<div class="split-row">
                    <span class="left"><i>${esc(item.role)}</i></span>
                    ${item.period ? `<span class="right">${esc(item.period)}</span>` : ""}
                  </div>`
                : ""
            }
            ${contentHtml}
          </div>`;
        })
        .join("");

      return sec(title, body);
    })
    .join("");

  const bottomSkillsRows = [
    !si.technical_after_education ? skillRow(L.technical, si.technical) : "",
    skillRow(L.language, si.language),
    skillRow(L.laboratory, si.laboratory),
    skillRow(L.certifications, si.certifications),
    skillRow(L.interests, si.interests),
  ]
    .filter(Boolean)
    .join("");

  const bottomSkillsHtml = bottomSkillsRows
    ? sec(L.skillsInterests, `<div class="skills-block">${bottomSkillsRows}</div>`)
    : "";

  const legacySummaryHtml = cv.legacySummary
    ? sec(L.summaryLegacy, `<p class="para">${esc(cv.legacySummary)}</p>`)
    : "";

  const fontStack = rtl
    ? `"Times New Roman", "Noto Naskh Arabic", Tahoma, Arial, serif`
    : `"Times New Roman", Times, Georgia, "Liberation Serif", serif`;

  const title = docTitle?.replace(/\.pdf$/i, "") || cv.name || "CV";

  return `<!doctype html>
<html lang="${language}" dir="${rtl ? "rtl" : "ltr"}">
<head>
<meta charset="utf-8">
<title>${esc(title)}</title>
<style>
* { box-sizing: border-box; }
@page { size: A4; margin: 0.55in; }
html, body {
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
  background: #ffffff;
  color: #000000;
  overflow-x: hidden;
}
body {
  font-family: ${fontStack};
  font-size: 10.2pt;
  line-height: 1.18;
  -webkit-print-color-adjust: exact;
  print-color-adjust: exact;
}
.cv-page {
  width: 100%;
  max-width: 100%;
  margin: 0;
  padding: 0;
}
.header {
  text-align: center;
  margin-bottom: 6pt;
}
h1.name {
  font-size: 14.5pt;
  font-weight: 700;
  margin: 0 0 2pt 0;
  letter-spacing: 0.01em;
}
.contact {
  font-size: 9.5pt;
  margin: 0;
}
.sec {
  width: 100%;
  max-width: 100%;
  margin-top: 7.5pt;
}
.sec h2 {
  font-size: 10.5pt;
  font-weight: 700;
  margin: 0 0 3.5pt 0;
  padding-bottom: 1.5pt;
  border-bottom: 1px solid #000000;
  text-align: start;
}
.entry {
  width: 100%;
  max-width: 100%;
  margin-bottom: 5pt;
  break-inside: avoid;
}
.split-row {
  width: 100%;
  max-width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  gap: 12px;
}
.split-row .left {
  min-width: 0;
  flex: 1 1 auto;
  overflow-wrap: break-word;
  word-break: break-word;
}
.split-row .right {
  flex-shrink: 0;
  white-space: nowrap;
  text-align: end;
}
.meta-line {
  margin-top: 1pt;
}
ul {
  margin: 1.5pt 0 0 0;
  padding-inline-start: 15pt;
}
li {
  margin-bottom: 1.2pt;
}
p.para {
  margin: 1.5pt 0 0 0;
  text-align: start;
}
.skills-block {
  display: flex;
  flex-direction: column;
  gap: 2pt;
}
.skill-row {
  margin: 0;
}
@media print {
  html, body, .cv-page {
    width: 100% !important;
    max-width: 100% !important;
    margin: 0 !important;
    padding: 0 !important;
  }
}
@media screen {
  .cv-page {
    width: 100%;
    max-width: 210mm;
    margin: 0 auto;
    padding: 0.55in;
  }
}
</style>
</head>
<body>
  <main class="cv-page">
    <header class="header">
      <h1 class="name">${esc(cv.name || "CV")}</h1>
      ${contactHtml ? `<p class="contact">${contactHtml}</p>` : ""}
    </header>
    ${legacySummaryHtml}
    ${sec(L.education, eduHtml)}
    ${topTechnicalHtml}
    ${sectionsHtml}
    ${bottomSkillsHtml}
  </main>
  <script>window.onload = function() { setTimeout(function() { window.print(); }, 250); };</script>
</body>
</html>`;
}

export function downloadCvPdf(cv: TailoredCv, fileName = "cv-tailored.pdf") {
  const html = buildHarvardPrintHtml(cv, fileName);
  const w = window.open("", "_blank");
  if (!w) throw new Error("Izinkan pop-up untuk mencetak atau menyimpan CV sebagai PDF.");
  w.document.open();
  w.document.write(html);
  w.document.close();
}
