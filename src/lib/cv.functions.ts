import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  bulletsToParagraph,
  cvFormats,
  cvLanguages,
  cvLanguageOptions,
  cvSectionKinds,
  HARVARD_LABELS,
  paragraphToBullets,
  type CvEducation,
  type CvSection,
  type CvSectionKind,
  type JobData,
  type TailorResult,
  type TailoredCv,
} from "./cv-types";

const ExtractInput = z.object({
  mode: z.enum(["text", "url", "image"]),
  text: z.string().optional(),
  url: z.string().optional(),
  image: z.string().optional(),
});

const EXTRACT_SYSTEM = `You extract structured job requirements from job postings (Indonesian or English).
Return strict JSON with keys: title, company, location, employment_type, responsibilities (string[]), requirements (string[]), skills (string[]), keywords (string[]).
Keep the original language of the posting. Never invent details that are not present; use "" or [] when unknown.`;

export const extractJob = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => ExtractInput.parse(data))
  .handler(async ({ data }): Promise<JobData> => {
    const { aiJson, fetchJobPage } = await import("./ai.server");

    let userContent: string | Array<Record<string, unknown>>;

    if (data.mode === "image") {
      if (!data.image) throw new Error("Gambar belum diunggah.");
      userContent = [
        { type: "text", text: "Baca poster lowongan ini dan ekstrak kualifikasinya sebagai JSON." },
        { type: "image_url", image_url: { url: data.image } },
      ];
    } else if (data.mode === "url") {
      if (!data.url) throw new Error("Link loker belum diisi.");
      const page = await fetchJobPage(data.url);
      userContent = `Ekstrak lowongan dari isi halaman berikut sebagai JSON:\n\n${page}`;
    } else {
      const text = (data.text ?? "").trim();
      if (text.length < 30) throw new Error("Teks lowongan terlalu pendek.");
      userContent = `Ekstrak lowongan berikut sebagai JSON:\n\n${text.slice(0, 20000)}`;
    }

    const result = await aiJson<Partial<JobData>>([
      { role: "system", content: EXTRACT_SYSTEM },
      { role: "user", content: userContent },
    ]);

    return {
      title: result.title ?? "",
      company: result.company ?? "",
      location: result.location ?? "",
      employment_type: result.employment_type ?? "",
      responsibilities: result.responsibilities ?? [],
      requirements: result.requirements ?? [],
      skills: result.skills ?? [],
      keywords: result.keywords ?? [],
    };
  });

const JobSchema = z.object({
  title: z.string(),
  company: z.string(),
  location: z.string(),
  employment_type: z.string(),
  responsibilities: z.array(z.string()),
  requirements: z.array(z.string()),
  skills: z.array(z.string()),
  keywords: z.array(z.string()),
});

const TAILOR_SYSTEM = `You are a strict Harvard College Mignone Center for Career Success (MCS) CV tailoring engine.
You MUST ONLY use facts literally present in the user's Master Data.
NEVER fabricate companies, job titles, locations, dates, metrics, degrees, GPA, coursework, thesis titles, certifications, languages, or interests. If a sub-field like location or gpa is absent in Master Data, return "".

HARD NEGATIVE CONSTRAINTS:
1. NEVER include a "headline" or "summary" field. Follow the pure Harvard MCS resume format starting directly with Name + Contact, then Education, then dynamic Experience/Category sections, then Skills & Interests.
2. NEVER use first-person pronouns ("I", "my", "me", "we", "our", "us", "saya", "kami", "kita", "aku") anywhere in the CV.
3. NEVER begin any achievement line or sentence with a date.
4. NEVER include photos, age, gender, marital status, religion, or "References available upon request".
5. NEVER mix spelled-out numbers and digits for quantification in the same document; use digits consistently (e.g., "5", "20%", "500", "$25,000", "Rp 15.000.000").
6. NEVER use em dashes ("—"); use commas, periods, colons, parentheses, or hyphens ("-") for date ranges.

HARVARD WRITING FORMULA (Action + Context + Quantified Result):
- Open every bullet point and every sentence in paragraph mode with a strong Action Verb aligned with the 9 Harvard categories (Leadership, Communication, Research, Technical, Teaching, Quantitative, Creative, Helping, Organizational).
- Focus on measurable outcomes and impact from Master Data, not passive duty lists.
- Use concise phrases rather than wordy full sentences.
- For English ("en"): omit excess articles ("a", "an", "the") so descriptions flow tightly, especially in paragraph mode.
- For Bahasa Indonesia ("id"): apply the same Harvard discipline using direct active operational verbs prefixed with "me-" (e.g., "Merancang", "Mengelola", "Menganalisis", "Mengoordinasikan", "Meningkatkan", "Mengembangkan"), zero personal pronouns, zero AI buzzwords/cliches.
- For Arabic ("ar"), Russian ("ru"), French ("fr"), and Spanish ("es"): apply the same Harvard discipline (strong action verbs, zero first-person pronouns, quantified outcomes, consistent digits).

DUAL FORMAT GENERATION (REQUIRED FOR EVERY ITEM):
For EVERY entry in "sections", populate BOTH:
- "bullets": string[] (2 to 5 concise action-verb achievement lines)
- "paragraph": string (the same achievements merged into 1 tight, cohesive paragraph where each sentence still starts with a strong action verb and omits excess articles)

SMART SECTION ORDERING & PURE VAULT MAPPING:
Map Master Data (work_experiences, educations, educations.activities, credentials, skills, profile) into these Harvard sections:
- Allowed "kind" values: "experience", "leadership_experience", "public_service_experience", "research_experience", "teaching_experience", "performing_arts_experience", "leadership_activities", "activities".
- Sort entries inside every section in strict reverse chronological order (most recent first).
- Adapt section order to the target job:
  - General roles: Education -> "experience" -> "leadership_activities" (if relevant data exists in Master Data) -> Skills & Interests.
  - Tech / IT / Software / Data / Engineering roles: set "skills_interests.technical_after_education" to true so Technical Skills renders immediately after Education.
  - Leadership / Public Service / Research / Teaching / Creative roles: promote the matching specialized section ("leadership_experience", "public_service_experience", "research_experience", "teaching_experience", "performing_arts_experience") above or as the primary section ahead of general "experience" when supported by Master Data.
- Map "skills_interests" strictly from Master Data skills and credentials:
  - "technical": software, programming languages, frameworks, tools (include fluency/level if present in Master Data).
  - "language": foreign/spoken languages and fluency if present in Master Data.
  - "laboratory": scientific/research lab techniques or tools if present in Master Data.
  - "certifications": relevant certifications/licenses from Master Data credentials.
  - "interests": genuine interests/activities from Master Data (or [] if none are present).

Return strict JSON matching this exact schema:
{
 "match_score": number 0-100,
 "missing_skills": string[],
 "highlights": string[],
 "cv": {
   "name": string,
   "contact": {"email": string, "phone": string, "location": string, "linkedin": string, "portfolio": string},
   "education": [
     {
       "institution": string,
       "location": string,
       "degree": string,
       "period": string,
       "gpa": string,
       "coursework": string,
       "thesis": string,
       "awards": string
     }
   ],
   "sections": [
     {
       "kind": "experience"|"leadership_experience"|"public_service_experience"|"research_experience"|"teaching_experience"|"performing_arts_experience"|"leadership_activities"|"activities",
       "items": [
         {
           "organization": string,
           "location": string,
           "role": string,
           "period": string,
           "bullets": string[],
           "paragraph": string
         }
       ]
     }
   ],
   "skills_interests": {
     "technical_after_education": boolean,
     "technical": string[],
     "language": string[],
     "laboratory": string[],
     "certifications": string[],
     "interests": string[]
   }
 }
}`;

const RefFile = z.object({ name: z.string(), mime: z.string(), dataUrl: z.string() });

const TailorInput = z.object({
  job: JobSchema,
  language: z.enum(cvLanguages).default("id"),
  format: z.enum(cvFormats).default("bullet"),
  style_notes: z.string().max(3000).optional(),
  references: z.array(RefFile).max(6).optional(),
});

function sanitizeSections(
  rawSections: unknown,
  labels: (typeof HARVARD_LABELS)[keyof typeof HARVARD_LABELS],
): CvSection[] {
  if (!Array.isArray(rawSections)) return [];
  const sections: CvSection[] = [];

  for (const sec of rawSections) {
    if (!sec || typeof sec !== "object") continue;
    const rec = sec as Record<string, unknown>;
    const rawKind = typeof rec["kind"] === "string" ? rec["kind"] : "experience";
    const kind: CvSectionKind = cvSectionKinds.includes(rawKind as CvSectionKind)
      ? (rawKind as CvSectionKind)
      : "experience";

    const rawItems = Array.isArray(rec["items"]) ? rec["items"] : [];
    const items = rawItems
      .filter((it): it is Record<string, unknown> => Boolean(it && typeof it === "object"))
      .map((it) => {
        const bullets = Array.isArray(it["bullets"])
          ? it["bullets"]
              .filter((b): b is string => typeof b === "string")
              .map((b) => b.trim())
              .filter(Boolean)
          : [];
        const rawParagraph = typeof it["paragraph"] === "string" ? it["paragraph"].trim() : "";
        const paragraph = rawParagraph || bulletsToParagraph(bullets);
        const normalizedBullets = bullets.length ? bullets : paragraphToBullets(paragraph);

        return {
          organization: typeof it["organization"] === "string" ? it["organization"].trim() : "",
          location: typeof it["location"] === "string" ? it["location"].trim() : "",
          role: typeof it["role"] === "string" ? it["role"].trim() : "",
          period: typeof it["period"] === "string" ? it["period"].trim() : "",
          bullets: normalizedBullets,
          paragraph,
        };
      })
      .filter((it) => it.organization || it.role || it.bullets.length > 0 || it.paragraph);

    if (items.length > 0) {
      sections.push({
        kind,
        title: labels.sections[kind],
        items,
      });
    }
  }

  return sections;
}

function sanitizeEducation(rawEducation: unknown): CvEducation[] {
  if (!Array.isArray(rawEducation)) return [];
  return rawEducation
    .filter((ed): ed is Record<string, unknown> => Boolean(ed && typeof ed === "object"))
    .map((ed) => ({
      institution: typeof ed["institution"] === "string" ? ed["institution"].trim() : "",
      location: typeof ed["location"] === "string" ? ed["location"].trim() : "",
      degree: typeof ed["degree"] === "string" ? ed["degree"].trim() : "",
      period: typeof ed["period"] === "string" ? ed["period"].trim() : "",
      gpa: typeof ed["gpa"] === "string" ? ed["gpa"].trim() : "",
      coursework: typeof ed["coursework"] === "string" ? ed["coursework"].trim() : "",
      thesis: typeof ed["thesis"] === "string" ? ed["thesis"].trim() : "",
      awards: typeof ed["awards"] === "string" ? ed["awards"].trim() : "",
    }))
    .filter((ed) => ed.institution || ed.degree);
}

function sanitizeStringArray(val: unknown): string[] {
  if (!Array.isArray(val)) return [];
  return val
    .filter((v): v is string => typeof v === "string")
    .map((v) => v.trim())
    .filter(Boolean);
}

export const tailorCv = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((data: unknown) => TailorInput.parse(data))
  .handler(async ({ data, context }): Promise<TailorResult> => {
    const { aiJson } = await import("./ai.server");
    const supabase = context.supabase;
    const userId = context.userId;

    const [profile, work, edu, skills, creds] = await Promise.all([
      supabase.from("profiles").select("*").eq("id", userId).maybeSingle(),
      supabase.from("work_experiences").select("*").eq("user_id", userId),
      supabase.from("educations").select("*").eq("user_id", userId),
      supabase.from("skills").select("*").eq("user_id", userId),
      supabase.from("credentials").select("*").eq("user_id", userId),
    ]);

    const master = {
      profile: profile.data ?? {},
      work_experiences: work.data ?? [],
      education: edu.data ?? [],
      skills: skills.data ?? [],
      certifications_and_projects: creds.data ?? [],
    };

    if (!master.work_experiences.length && !master.education.length) {
      throw new Error("Brankas data masih kosong. Isi dulu pengalaman atau pendidikan Anda.");
    }

    const langName =
      cvLanguageOptions.find((option) => option.value === data.language)?.prompt ??
      "Bahasa Indonesia";
    const labels = HARVARD_LABELS[data.language];
    const refs = data.references ?? [];
    const extra = `
OUTPUT LANGUAGE: Write every CV text field (degrees, coursework, thesis, awards, role titles, bullets, paragraphs, skills_interests entries, missing_skills, highlights) in ${langName}, regardless of the job description language. Translating the user's facts is allowed; keep person names, company names, institution names, emails, and URLs as written.
PRIMARY PRESENTATION FORMAT: The user initially selected "${data.format}" mode, so make sure BOTH "bullets" and "paragraph" are impeccably written for every item so the user can toggle seamlessly between Bullet Points and Paragraph Format.
${refs.length ? `REFERENCE CVs: The user attached ${refs.length} example CV(s). Learn ONLY their style: phrasing rhythm, density, and emphasis. NEVER copy any facts, names, companies, numbers, or skills from the reference CVs — they belong to other people.` : ""}
${data.style_notes?.trim() ? `USER STYLE PREFERENCES (style only, never a source of facts): ${data.style_notes.trim()}` : ""}`;

    const userContent: Array<Record<string, unknown>> = [
      {
        type: "text",
        text: `MASTER DATA (satu-satunya sumber fakta):\n${JSON.stringify(master)}\n\nJOB DESCRIPTION:\n${JSON.stringify(data.job)}`,
      },
    ];
    refs.forEach((f, i) => {
      userContent.push({
        type: "text",
        text: `CONTOH CV REFERENSI #${i + 1} (gaya saja, bukan fakta):`,
      });
      userContent.push(
        f.mime.startsWith("image/")
          ? { type: "image_url", image_url: { url: f.dataUrl } }
          : { type: "file", file: { filename: f.name, file_data: f.dataUrl } },
      );
    });

    const result = await aiJson<{
      match_score?: number;
      missing_skills?: string[];
      highlights?: string[];
      cv?: Record<string, unknown>;
    }>([
      { role: "system", content: TAILOR_SYSTEM + extra },
      { role: "user", content: userContent },
    ]);

    const rawCv = (result.cv ?? {}) as Record<string, unknown>;
    const rawContact = (rawCv["contact"] ?? {}) as Record<string, unknown>;
    const rawSkillsInterests = (rawCv["skills_interests"] ?? {}) as Record<string, unknown>;

    const cv: TailoredCv = {
      language: data.language,
      format: data.format,
      name: typeof rawCv["name"] === "string" ? rawCv["name"].trim() : "",
      contact: {
        email: typeof rawContact["email"] === "string" ? rawContact["email"].trim() : "",
        phone: typeof rawContact["phone"] === "string" ? rawContact["phone"].trim() : "",
        location: typeof rawContact["location"] === "string" ? rawContact["location"].trim() : "",
        linkedin: typeof rawContact["linkedin"] === "string" ? rawContact["linkedin"].trim() : "",
        portfolio:
          typeof rawContact["portfolio"] === "string" ? rawContact["portfolio"].trim() : "",
      },
      education: sanitizeEducation(rawCv["education"]),
      sections: sanitizeSections(rawCv["sections"], labels),
      skills_interests: {
        technical_after_education: Boolean(rawSkillsInterests["technical_after_education"]),
        technical: sanitizeStringArray(rawSkillsInterests["technical"]),
        language: sanitizeStringArray(rawSkillsInterests["language"]),
        laboratory: sanitizeStringArray(rawSkillsInterests["laboratory"]),
        certifications: sanitizeStringArray(rawSkillsInterests["certifications"]),
        interests: sanitizeStringArray(rawSkillsInterests["interests"]),
      },
    };

    const score = Math.max(0, Math.min(100, Math.round(result.match_score ?? 0)));
    const missing = sanitizeStringArray(result.missing_skills);

    const saved = await supabase
      .from("generated_cvs")
      .insert({
        user_id: userId,
        job_title: data.job.title,
        job_company: data.job.company,
        job_data: data.job,
        match_score: score,
        missing_skills: missing,
        cv,
      })
      .select("id")
      .single();

    return {
      id: saved.data?.id ?? "",
      match_score: score,
      missing_skills: missing,
      highlights: sanitizeStringArray(result.highlights),
      cv,
    };
  });
