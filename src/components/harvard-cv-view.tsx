import { useEffect, useId, useRef, useState } from "react";
import {
  bulletsToParagraph,
  formatContactItems,
  HARVARD_LABELS,
  normalizeHarvardCv,
  paragraphToBullets,
  type CvEducation,
  type CvSection,
  type CvSectionItem,
  type CvSkillsInterests,
  type TailoredCv,
} from "@/lib/cv-types";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

const BORDER_CONTRAST = "border-[oklch(0.52_0.021_265)]";
const FIELD_CONTRAST = `${BORDER_CONTRAST} bg-background/40 focus-visible:ring-2 focus-visible:ring-ring`;

export function HarvardPreviewCanvas({ cv: rawCv }: { cv: TailoredCv }) {
  const cv = normalizeHarvardCv(rawCv);
  const L = HARVARD_LABELS[cv.language];
  const rtl = cv.language === "ar";
  const sep = rtl ? "، " : ", ";
  const contactItems = formatContactItems(cv.contact);
  const si = cv.skills_interests;

  const fontFamily = rtl
    ? '"Times New Roman", "Noto Naskh Arabic", Tahoma, Arial, serif'
    : '"Times New Roman", Times, Georgia, "Liberation Serif", serif';

  const hasAnyContent =
    Boolean(cv.name) ||
    cv.education.length > 0 ||
    cv.sections.length > 0 ||
    si.technical.length > 0 ||
    si.language.length > 0 ||
    si.laboratory.length > 0 ||
    si.certifications.length > 0 ||
    si.interests.length > 0;

  if (!hasAnyContent) {
    return (
      <div className="rounded-lg border border-dashed border-[oklch(0.52_0.021_265)] p-8 text-center text-sm text-muted-foreground">
        Pratinjau CV kosong. Buka tab Edit Isi untuk mengisi data CV Anda.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-[oklch(0.42_0.021_265)] bg-[oklch(0.14_0.015_265)] p-2 sm:p-4">
      <article
        dir={rtl ? "rtl" : "ltr"}
        lang={cv.language}
        style={{ fontFamily }}
        aria-label="Pratinjau CV standar Harvard"
        className="mx-auto w-full max-w-[816px] rounded-sm bg-white px-5 py-6 text-[13px] leading-[1.22] text-black shadow-panel sm:px-11 sm:py-10 sm:text-[13.6px]"
      >
        <header className="mb-2.5 text-center">
          <h2
            style={{ fontFamily }}
            className="text-[18px] font-bold tracking-normal text-black sm:text-[19.5px]"
          >
            {cv.name || "Nama Lengkap"}
          </h2>
          {contactItems.length > 0 && (
            <p className="mt-0.5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5 text-[11.5px] text-black sm:text-[12.5px]">
              {contactItems.map((item, idx) => (
                <span key={`${item}-${idx}`} className="inline-flex items-center gap-1.5">
                  {idx > 0 && <span aria-hidden="true">•</span>}
                  <span dir="auto" className="break-all sm:break-normal">
                    {item}
                  </span>
                </span>
              ))}
            </p>
          )}
        </header>

        {cv.legacySummary && (
          <section className="mt-3">
            <SectionHeading title={L.summaryLegacy} />
            <p className="mt-1 text-start">{cv.legacySummary}</p>
          </section>
        )}

        {cv.education.length > 0 && (
          <section className="mt-3">
            <SectionHeading title={L.education} />
            <div className="mt-1.5 space-y-2">
              {cv.education.map((ed, idx) => {
                const degreeWithGpa = [ed.degree, ed.gpa ? `${L.gpa}: ${ed.gpa}` : ""]
                  .filter(Boolean)
                  .join(". ");

                return (
                  <div key={`${ed.institution}-${idx}`} className="space-y-0.5">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <span className="font-bold">{ed.institution}</span>
                      {ed.location && <span className="shrink-0 text-end">{ed.location}</span>}
                    </div>
                    {(degreeWithGpa || ed.period) && (
                      <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                        <span>
                          {ed.degree && <span className="italic">{ed.degree}</span>}
                          {ed.degree && ed.gpa ? ". " : ""}
                          {ed.gpa ? `${L.gpa}: ${ed.gpa}` : ""}
                        </span>
                        {ed.period && <span className="shrink-0 text-end">{ed.period}</span>}
                      </div>
                    )}
                    {ed.coursework && (
                      <p>
                        <span className="font-bold">{L.coursework}: </span>
                        {ed.coursework}
                      </p>
                    )}
                    {ed.thesis && (
                      <p>
                        <span className="font-bold">{L.thesis}: </span>
                        {ed.thesis}
                      </p>
                    )}
                    {ed.awards && (
                      <p>
                        <span className="font-bold">{L.awards}: </span>
                        {ed.awards}
                      </p>
                    )}
                    {!ed.coursework && !ed.thesis && !ed.awards && ed.details && (
                      <p>{ed.details}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {si.technical_after_education && si.technical.length > 0 && (
          <section className="mt-3">
            <SectionHeading title={L.technicalSkills} />
            <p className="mt-1.5">
              <span className="font-bold">{L.technical}: </span>
              {si.technical.join(sep)}
            </p>
          </section>
        )}

        {cv.sections.map((sec, sIdx) => (
          <section key={`${sec.kind}-${sIdx}`} className="mt-3">
            <SectionHeading title={sec.title || L.sections[sec.kind]} />
            <div className="mt-1.5 space-y-2">
              {sec.items.map((item, iIdx) => (
                <div key={`${item.organization}-${iIdx}`} className="space-y-0.5">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                    <span className="font-bold">{item.organization}</span>
                    {item.location && <span className="shrink-0 text-end">{item.location}</span>}
                  </div>
                  {(item.role || item.period) && (
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4">
                      <span className="italic">{item.role}</span>
                      {item.period && <span className="shrink-0 text-end">{item.period}</span>}
                    </div>
                  )}
                  {cv.format === "paragraph" ? (
                    item.paragraph ? (
                      <p className="pt-0.5 text-start">{item.paragraph}</p>
                    ) : null
                  ) : item.bullets.length > 0 ? (
                    <ul className="list-disc space-y-0.5 ps-5 pt-0.5">
                      {item.bullets.map((b, bIdx) => (
                        <li key={bIdx}>{b}</li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ))}

        {((!si.technical_after_education && si.technical.length > 0) ||
          si.language.length > 0 ||
          si.laboratory.length > 0 ||
          si.certifications.length > 0 ||
          si.interests.length > 0) && (
          <section className="mt-3">
            <SectionHeading title={L.skillsInterests} />
            <div className="mt-1.5 space-y-1">
              {!si.technical_after_education && si.technical.length > 0 && (
                <p>
                  <span className="font-bold">{L.technical}: </span>
                  {si.technical.join(sep)}
                </p>
              )}
              {si.language.length > 0 && (
                <p>
                  <span className="font-bold">{L.language}: </span>
                  {si.language.join(sep)}
                </p>
              )}
              {si.laboratory.length > 0 && (
                <p>
                  <span className="font-bold">{L.laboratory}: </span>
                  {si.laboratory.join(sep)}
                </p>
              )}
              {si.certifications.length > 0 && (
                <p>
                  <span className="font-bold">{L.certifications}: </span>
                  {si.certifications.join(sep)}
                </p>
              )}
              {si.interests.length > 0 && (
                <p>
                  <span className="font-bold">{L.interests}: </span>
                  {si.interests.join(sep)}
                </p>
              )}
            </div>
          </section>
        )}
      </article>
    </div>
  );
}

function SectionHeading({ title }: { title: string }) {
  return (
    <h3
      style={{ fontFamily: "inherit", letterSpacing: "normal" }}
      className="border-b border-black pb-0.5 text-start text-[13.5px] font-bold text-black sm:text-[14px]"
    >
      {title}
    </h3>
  );
}

export function HarvardCvEditor({
  cv: rawCv,
  onChange,
}: {
  cv: TailoredCv;
  onChange: (next: TailoredCv) => void;
}) {
  const norm = normalizeHarvardCv(rawCv);
  const L = HARVARD_LABELS[norm.language];
  const baseId = useId();
  const rtl = norm.language === "ar";

  const commit = (patch: Partial<TailoredCv>) => {
    onChange({
      ...rawCv,
      language: norm.language,
      format: norm.format,
      name: norm.name,
      contact: norm.contact,
      education: norm.education,
      sections: norm.sections,
      skills_interests: norm.skills_interests,
      ...patch,
    });
  };

  const updateEdu = (idx: number, patch: Partial<CvEducation>) => {
    const next = norm.education.map((ed, i) => (i === idx ? { ...ed, ...patch } : ed));
    commit({ education: next });
  };

  const updateSectionItem = (sIdx: number, iIdx: number, patch: Partial<CvSectionItem>) => {
    const nextSections: CvSection[] = norm.sections.map((sec, idx) => {
      if (idx !== sIdx) return sec;
      const items = sec.items.map((item, j) => (j === iIdx ? { ...item, ...patch } : item));
      return { ...sec, items };
    });
    commit({ sections: nextSections });
  };

  const updateSkills = (patch: Partial<CvSkillsInterests>) => {
    commit({
      skills_interests: {
        ...norm.skills_interests,
        ...patch,
      },
    });
  };

  return (
    <div className="space-y-6" dir={rtl ? "rtl" : "ltr"}>
      <div className={cn("space-y-4 rounded-lg border bg-background/30 p-4", BORDER_CONTRAST)}>
        <p className="text-sm font-semibold">Header & Kontak</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <EditorField
            id={`${baseId}-name`}
            label="Nama lengkap"
            value={norm.name}
            onChange={(v) => commit({ name: v })}
          />
          <EditorField
            id={`${baseId}-loc`}
            label="Domisili / Kota"
            value={norm.contact.location}
            onChange={(v) => commit({ contact: { ...norm.contact, location: v } })}
          />
          <EditorField
            id={`${baseId}-email`}
            label="Email"
            value={norm.contact.email}
            onChange={(v) => commit({ contact: { ...norm.contact, email: v } })}
          />
          <EditorField
            id={`${baseId}-phone`}
            label="Nomor telepon"
            value={norm.contact.phone}
            onChange={(v) => commit({ contact: { ...norm.contact, phone: v } })}
          />
          <EditorField
            id={`${baseId}-linkedin`}
            label="LinkedIn"
            value={norm.contact.linkedin}
            onChange={(v) => commit({ contact: { ...norm.contact, linkedin: v } })}
          />
          <EditorField
            id={`${baseId}-portfolio`}
            label="Portofolio"
            value={norm.contact.portfolio}
            onChange={(v) => commit({ contact: { ...norm.contact, portfolio: v } })}
          />
        </div>
      </div>

      {norm.education.length > 0 && (
        <div className="space-y-3">
          <p className="text-sm font-semibold">{L.education}</p>
          {norm.education.map((ed, idx) => (
            <div
              key={idx}
              className={cn("space-y-3 rounded-lg border bg-background/30 p-4", BORDER_CONTRAST)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <EditorField
                  id={`${baseId}-ed-inst-${idx}`}
                  label="Institusi"
                  value={ed.institution}
                  onChange={(v) => updateEdu(idx, { institution: v })}
                />
                <EditorField
                  id={`${baseId}-ed-loc-${idx}`}
                  label="Kota / Lokasi"
                  value={ed.location ?? ""}
                  onChange={(v) => updateEdu(idx, { location: v })}
                />
                <EditorField
                  id={`${baseId}-ed-deg-${idx}`}
                  label="Gelar & Konsentrasi"
                  value={ed.degree}
                  onChange={(v) => updateEdu(idx, { degree: v })}
                />
                <EditorField
                  id={`${baseId}-ed-per-${idx}`}
                  label="Periode / Tahun Lulus"
                  value={ed.period}
                  onChange={(v) => updateEdu(idx, { period: v })}
                />
                <EditorField
                  id={`${baseId}-ed-gpa-${idx}`}
                  label={`${L.gpa} (opsional)`}
                  value={ed.gpa ?? ""}
                  onChange={(v) => updateEdu(idx, { gpa: v })}
                />
                <EditorField
                  id={`${baseId}-ed-cw-${idx}`}
                  label={`${L.coursework} (opsional)`}
                  value={ed.coursework ?? ""}
                  onChange={(v) => updateEdu(idx, { coursework: v })}
                />
                <EditorField
                  id={`${baseId}-ed-th-${idx}`}
                  label={`${L.thesis} (opsional)`}
                  value={ed.thesis ?? ""}
                  onChange={(v) => updateEdu(idx, { thesis: v })}
                />
                <EditorField
                  id={`${baseId}-ed-aw-${idx}`}
                  label={`${L.awards} (opsional)`}
                  value={ed.awards ?? ""}
                  onChange={(v) => updateEdu(idx, { awards: v })}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {norm.sections.map((sec, sIdx) => (
        <div key={`${sec.kind}-${sIdx}`} className="space-y-3">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <Label htmlFor={`${baseId}-sec-title-${sIdx}`} className="text-sm font-semibold">
              Judul Bagian #{sIdx + 1}
            </Label>
            <Input
              id={`${baseId}-sec-title-${sIdx}`}
              className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9 sm:max-w-xs")}
              value={sec.title || L.sections[sec.kind]}
              onChange={(e) => {
                const nextSections = norm.sections.map((s, idx) =>
                  idx === sIdx ? { ...s, title: e.target.value } : s,
                );
                commit({ sections: nextSections });
              }}
            />
          </div>
          {sec.items.map((item, iIdx) => (
            <div
              key={iIdx}
              className={cn("space-y-3 rounded-lg border bg-background/30 p-4", BORDER_CONTRAST)}
            >
              <div className="grid gap-3 sm:grid-cols-2">
                <EditorField
                  id={`${baseId}-s-${sIdx}-${iIdx}-org`}
                  label="Perusahaan / Organisasi"
                  value={item.organization}
                  onChange={(v) => updateSectionItem(sIdx, iIdx, { organization: v })}
                />
                <EditorField
                  id={`${baseId}-s-${sIdx}-${iIdx}-loc`}
                  label="Kota / Lokasi"
                  value={item.location ?? ""}
                  onChange={(v) => updateSectionItem(sIdx, iIdx, { location: v })}
                />
                <EditorField
                  id={`${baseId}-s-${sIdx}-${iIdx}-role`}
                  label="Jabatan / Peran"
                  value={item.role}
                  onChange={(v) => updateSectionItem(sIdx, iIdx, { role: v })}
                />
                <EditorField
                  id={`${baseId}-s-${sIdx}-${iIdx}-per`}
                  label="Periode"
                  value={item.period}
                  onChange={(v) => updateSectionItem(sIdx, iIdx, { period: v })}
                />
              </div>

              {norm.format === "bullet" ? (
                <BulletsField
                  id={`${baseId}-s-${sIdx}-${iIdx}-bul`}
                  bullets={item.bullets}
                  onChange={(nextBullets) =>
                    updateSectionItem(sIdx, iIdx, {
                      bullets: nextBullets,
                      paragraph: bulletsToParagraph(nextBullets),
                    })
                  }
                />
              ) : (
                <div className="space-y-1.5">
                  <Label htmlFor={`${baseId}-s-${sIdx}-${iIdx}-para`}>
                    Paragraf Pengalaman (mode Paragraph)
                  </Label>
                  <Textarea
                    id={`${baseId}-s-${sIdx}-${iIdx}-para`}
                    rows={4}
                    className={FIELD_CONTRAST}
                    value={item.paragraph ?? ""}
                    onChange={(e) => {
                      const nextPara = e.target.value;
                      updateSectionItem(sIdx, iIdx, {
                        paragraph: nextPara,
                        bullets: paragraphToBullets(nextPara),
                      });
                    }}
                  />
                </div>
              )}
            </div>
          ))}
        </div>
      ))}

      <div className={cn("space-y-4 rounded-lg border bg-background/30 p-4", BORDER_CONTRAST)}>
        <p className="text-sm font-semibold">{L.skillsInterests}</p>
        <label
          htmlFor={`${baseId}-tech-top`}
          className="flex min-h-11 cursor-pointer items-center gap-2.5 text-sm sm:min-h-8"
        >
          <Checkbox
            id={`${baseId}-tech-top`}
            checked={Boolean(norm.skills_interests.technical_after_education)}
            onCheckedChange={(v) => updateSkills({ technical_after_education: v === true })}
          />
          Tempatkan {L.technicalSkills} tepat di bawah {L.education} (disarankan untuk posisi
          IT/Data)
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <CommaListField
            id={`${baseId}-sk-tech`}
            label={`${L.technical} (pisahkan koma)`}
            items={norm.skills_interests.technical}
            onChange={(items) => updateSkills({ technical: items })}
          />
          <CommaListField
            id={`${baseId}-sk-lang`}
            label={`${L.language} (pisahkan koma)`}
            items={norm.skills_interests.language}
            onChange={(items) => updateSkills({ language: items })}
          />
          <CommaListField
            id={`${baseId}-sk-lab`}
            label={`${L.laboratory} (pisahkan koma)`}
            items={norm.skills_interests.laboratory}
            onChange={(items) => updateSkills({ laboratory: items })}
          />
          <CommaListField
            id={`${baseId}-sk-cert`}
            label={`${L.certifications} (pisahkan koma)`}
            items={norm.skills_interests.certifications}
            onChange={(items) => updateSkills({ certifications: items })}
          />
          <CommaListField
            id={`${baseId}-sk-int`}
            label={`${L.interests} (pisahkan koma)`}
            items={norm.skills_interests.interests}
            onChange={(items) => updateSkills({ interests: items })}
            className="sm:col-span-2"
          />
        </div>
      </div>
    </div>
  );
}

function BulletsField({
  id,
  bullets,
  onChange,
}: {
  id: string;
  bullets: string[];
  onChange: (next: string[]) => void;
}) {
  const joined = bullets.join("\n");
  const [text, setText] = useState(joined);
  const lastEmittedRef = useRef(joined);

  useEffect(() => {
    if (joined !== lastEmittedRef.current) {
      lastEmittedRef.current = joined;
      setText(joined);
    }
  }, [joined]);

  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>Poin Pencapaian (satu per baris)</Label>
      <Textarea
        id={id}
        rows={Math.max(3, bullets.length + 1)}
        className={FIELD_CONTRAST}
        value={text}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          const next = raw
            .split("\n")
            .map((l) => l.trim())
            .filter(Boolean);
          lastEmittedRef.current = next.join("\n");
          onChange(next);
        }}
      />
    </div>
  );
}

function CommaListField({
  id,
  label,
  items,
  onChange,
  className,
}: {
  id: string;
  label: string;
  items: string[];
  onChange: (next: string[]) => void;
  className?: string;
}) {
  const joined = items.join(", ");
  const [text, setText] = useState(joined);
  const lastEmittedRef = useRef(joined);

  useEffect(() => {
    if (joined !== lastEmittedRef.current) {
      lastEmittedRef.current = joined;
      setText(joined);
    }
  }, [joined]);

  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9")}
        value={text}
        onChange={(e) => {
          const raw = e.target.value;
          setText(raw);
          const next = raw
            .split(",")
            .map((s) => s.trim())
            .filter(Boolean);
          lastEmittedRef.current = next.join(", ");
          onChange(next);
        }}
      />
    </div>
  );
}

function EditorField({
  id,
  label,
  value,
  onChange,
  className,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        className={cn(FIELD_CONTRAST, "min-h-11 sm:min-h-9")}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
