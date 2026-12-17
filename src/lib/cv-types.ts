export const cvLanguages = ["id", "ar", "en", "ru", "fr", "es"] as const;
export type CvLanguage = (typeof cvLanguages)[number];

export const cvLanguageOptions: { value: CvLanguage; label: string; prompt: string }[] = [
  { value: "id", label: "Bahasa Indonesia", prompt: "Bahasa Indonesia" },
  { value: "ar", label: "العربية (Bahasa Arab)", prompt: "Arabic (Modern Standard Arabic, فصحى)" },
  { value: "en", label: "English", prompt: "English" },
  { value: "ru", label: "Русский (Rusia)", prompt: "Russian" },
  { value: "fr", label: "Français (Prancis)", prompt: "French" },
  { value: "es", label: "Español (Spanyol)", prompt: "Spanish" },
];

export const cvFormats = ["bullet", "paragraph"] as const;
export type CvFormat = (typeof cvFormats)[number];

export const cvFormatOptions: { value: CvFormat; label: string; description: string }[] = [
  {
    value: "bullet",
    label: "Bullet Points",
    description: "Setiap pencapaian diawali simbol bullet agar cepat dipindai perekrut.",
  },
  {
    value: "paragraph",
    label: "Paragraph Format",
    description: "Pencapaian per peran digabung menjadi paragraf padat dengan kata kerja aktif.",
  },
];

export const cvSectionKinds = [
  "experience",
  "leadership_experience",
  "public_service_experience",
  "research_experience",
  "teaching_experience",
  "performing_arts_experience",
  "leadership_activities",
  "activities",
] as const;
export type CvSectionKind = (typeof cvSectionKinds)[number];

export type JobData = {
  title: string;
  company: string;
  location: string;
  employment_type: string;
  responsibilities: string[];
  requirements: string[];
  skills: string[];
  keywords: string[];
};

export type CvExperience = {
  company: string;
  position: string;
  period: string;
  location?: string;
  bullets: string[];
  paragraph?: string;
};

export type CvSectionItem = {
  organization: string;
  location?: string;
  role: string;
  period: string;
  bullets: string[];
  paragraph?: string;
};

export type CvSection = {
  kind: CvSectionKind;
  title?: string;
  items: CvSectionItem[];
};

export type CvEducation = {
  institution: string;
  location?: string;
  degree: string;
  period: string;
  gpa?: string;
  coursework?: string;
  thesis?: string;
  awards?: string;
  details?: string;
};

export type CvSkillsInterests = {
  technical_after_education?: boolean;
  technical: string[];
  language: string[];
  laboratory: string[];
  certifications: string[];
  interests: string[];
};

export type TailoredCv = {
  language?: CvLanguage;
  format?: CvFormat;
  name: string;
  contact: {
    email: string;
    phone: string;
    location: string;
    linkedin: string;
    portfolio: string;
  };
  education: CvEducation[];
  sections?: CvSection[];
  skills_interests?: CvSkillsInterests;
  // Legacy fields preserved optional for older records in generated_cvs
  headline?: string;
  summary?: string;
  experiences?: CvExperience[];
  hard_skills?: string[];
  soft_skills?: string[];
  certifications?: { name: string; detail: string }[];
};

export type TailorResult = {
  id: string;
  match_score: number;
  missing_skills: string[];
  highlights: string[];
  cv: TailoredCv;
};

export type VaultImportData = {
  profile: {
    full_name: string;
    email: string;
    phone: string;
    location: string;
    linkedin_url: string;
    portfolio_url: string;
    summary: string;
  };
  work_experiences: {
    company: string;
    position: string;
    start_date: string;
    end_date: string;
    description: string;
    achievements: string;
  }[];
  educations: {
    institution: string;
    degree: string;
    field: string;
    start_year: string;
    end_year: string;
    gpa: string;
    activities: string;
  }[];
  skills: { name: string; category: string; level: string }[];
  credentials: { kind: string; name: string; description: string; year: string; link: string }[];
};

export const emptyJob: JobData = {
  title: "",
  company: "",
  location: "",
  employment_type: "",
  responsibilities: [],
  requirements: [],
  skills: [],
  keywords: [],
};

export type HarvardLabels = {
  sections: Record<CvSectionKind, string>;
  education: string;
  technicalSkills: string;
  skillsInterests: string;
  gpa: string;
  coursework: string;
  thesis: string;
  awards: string;
  technical: string;
  language: string;
  laboratory: string;
  certifications: string;
  interests: string;
  summaryLegacy: string;
};

export const HARVARD_LABELS: Record<CvLanguage, HarvardLabels> = {
  id: {
    education: "Pendidikan",
    technicalSkills: "Keahlian Teknis",
    skillsInterests: "Keahlian & Minat",
    gpa: "IPK",
    coursework: "Mata Kuliah Relevan",
    thesis: "Tugas Akhir",
    awards: "Penghargaan",
    technical: "Teknis",
    language: "Bahasa",
    laboratory: "Laboratorium",
    certifications: "Sertifikasi",
    interests: "Minat",
    summaryLegacy: "Ringkasan",
    sections: {
      experience: "Pengalaman",
      leadership_experience: "Pengalaman Kepemimpinan",
      public_service_experience: "Pengalaman Layanan Publik",
      research_experience: "Pengalaman Riset",
      teaching_experience: "Pengalaman Mengajar",
      performing_arts_experience: "Pengalaman Seni Pertunjukan",
      leadership_activities: "Kepemimpinan & Aktivitas",
      activities: "Aktivitas",
    },
  },
  en: {
    education: "Education",
    technicalSkills: "Technical Skills",
    skillsInterests: "Skills & Interests",
    gpa: "GPA",
    coursework: "Relevant Coursework",
    thesis: "Thesis",
    awards: "Honors & Awards",
    technical: "Technical",
    language: "Language",
    laboratory: "Laboratory",
    certifications: "Certifications",
    interests: "Interests",
    summaryLegacy: "Summary",
    sections: {
      experience: "Experience",
      leadership_experience: "Leadership Experience",
      public_service_experience: "Public Service Experience",
      research_experience: "Research Experience",
      teaching_experience: "Teaching Experience",
      performing_arts_experience: "Performing Arts Experience",
      leadership_activities: "Leadership & Activities",
      activities: "Activities",
    },
  },
  ar: {
    education: "التعليم",
    technicalSkills: "المهارات التقنية",
    skillsInterests: "المهارات والاهتمامات",
    gpa: "المعدل",
    coursework: "المقررات ذات الصلة",
    thesis: "الأطروحة",
    awards: "الجوائز والتكريمات",
    technical: "المهارات التقنية",
    language: "اللغات",
    laboratory: "المختبر",
    certifications: "الشهادات",
    interests: "الاهتمامات",
    summaryLegacy: "الملخص المهني",
    sections: {
      experience: "الخبرات",
      leadership_experience: "خبرات القيادة",
      public_service_experience: "خبرات الخدمة العامة",
      research_experience: "الخبرات البحثية",
      teaching_experience: "خبرات التدريس",
      performing_arts_experience: "خبرات الفنون الأدائية",
      leadership_activities: "القيادة والأنشطة",
      activities: "الأنشطة",
    },
  },
  ru: {
    education: "Образование",
    technicalSkills: "Технические навыки",
    skillsInterests: "Навыки и интересы",
    gpa: "Средний балл",
    coursework: "Профильные курсы",
    thesis: "Дипломная работа",
    awards: "Награды и отличия",
    technical: "Технические",
    language: "Языки",
    laboratory: "Лаборатория",
    certifications: "Сертификаты",
    interests: "Интересы",
    summaryLegacy: "Профиль",
    sections: {
      experience: "Опыт работы",
      leadership_experience: "Опыт руководства",
      public_service_experience: "Общественная деятельность",
      research_experience: "Исследовательский опыт",
      teaching_experience: "Преподавательский опыт",
      performing_arts_experience: "Сценический опыт",
      leadership_activities: "Лидерство и активность",
      activities: "Активности",
    },
  },
  fr: {
    education: "Formation",
    technicalSkills: "Compétences techniques",
    skillsInterests: "Compétences et centres d'intérêt",
    gpa: "Moyenne",
    coursework: "Cours pertinents",
    thesis: "Mémoire",
    awards: "Distinctions",
    technical: "Technique",
    language: "Langues",
    laboratory: "Laboratoire",
    certifications: "Certifications",
    interests: "Centres d'intérêt",
    summaryLegacy: "Profil",
    sections: {
      experience: "Expérience",
      leadership_experience: "Expérience en leadership",
      public_service_experience: "Expérience en service public",
      research_experience: "Expérience de recherche",
      teaching_experience: "Expérience d'enseignement",
      performing_arts_experience: "Arts du spectacle",
      leadership_activities: "Leadership et activités",
      activities: "Activités",
    },
  },
  es: {
    education: "Educación",
    technicalSkills: "Habilidades técnicas",
    skillsInterests: "Habilidades e intereses",
    gpa: "Promedio",
    coursework: "Cursos relevantes",
    thesis: "Tesis",
    awards: "Reconocimientos",
    technical: "Técnicas",
    language: "Idiomas",
    laboratory: "Laboratorio",
    certifications: "Certificaciones",
    interests: "Intereses",
    summaryLegacy: "Perfil",
    sections: {
      experience: "Experiencia",
      leadership_experience: "Experiencia de liderazgo",
      public_service_experience: "Experiencia en servicio público",
      research_experience: "Experiencia en investigación",
      teaching_experience: "Experiencia docente",
      performing_arts_experience: "Artes escénicas",
      leadership_activities: "Liderazgo y actividades",
      activities: "Actividades",
    },
  },
};

const ARABIC_RE = /[\u0600-\u06FF]/;
const CYRILLIC_RE = /[\u0400-\u04FF]/;

export function detectCvLanguage(cv: TailoredCv): CvLanguage {
  if (cv.language && cvLanguages.includes(cv.language)) return cv.language;
  const text = JSON.stringify(cv);
  if (ARABIC_RE.test(text)) return "ar";
  if (CYRILLIC_RE.test(text)) return "ru";
  return "id";
}

export function cleanUrlDisplay(raw: string): string {
  return raw
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/+$/, "");
}

export function formatContactItems(contact: TailoredCv["contact"]): string[] {
  return [
    contact.location?.trim(),
    contact.email?.trim(),
    contact.phone?.trim(),
    cleanUrlDisplay(contact.linkedin ?? ""),
    cleanUrlDisplay(contact.portfolio ?? ""),
  ].filter(Boolean) as string[];
}

export function bulletsToParagraph(bullets: string[]): string {
  const cleaned = bullets
    .map((b) => b.trim().replace(/^[\u2022\-*]\s*/, ""))
    .filter(Boolean)
    .map((b) => (/[.!?]$/.test(b) ? b : `${b}.`));
  return cleaned.join(" ");
}

export function paragraphToBullets(paragraph: string): string[] {
  return paragraph
    .split(/(?<=[.!?])\s+|\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
}

export type NormalizedHarvardCv = {
  language: CvLanguage;
  format: CvFormat;
  name: string;
  contact: TailoredCv["contact"];
  education: CvEducation[];
  sections: CvSection[];
  skills_interests: CvSkillsInterests;
  legacySummary?: string;
};

export function normalizeHarvardCv(raw: TailoredCv): NormalizedHarvardCv {
  const language = detectCvLanguage(raw);
  const format: CvFormat = raw.format === "paragraph" ? "paragraph" : "bullet";
  const labels = HARVARD_LABELS[language];

  const education: CvEducation[] = (raw.education ?? []).map((ed) => ({
    institution: ed.institution ?? "",
    location: ed.location ?? "",
    degree: ed.degree ?? "",
    period: ed.period ?? "",
    gpa: ed.gpa ?? "",
    coursework: ed.coursework ?? "",
    thesis: ed.thesis ?? "",
    awards: ed.awards ?? "",
    details: ed.details ?? "",
  }));

  let sections: CvSection[] = [];
  if (raw.sections && raw.sections.length > 0) {
    sections = raw.sections.map((sec) => ({
      kind: cvSectionKinds.includes(sec.kind) ? sec.kind : "experience",
      title:
        sec.title?.trim() ||
        labels.sections[cvSectionKinds.includes(sec.kind) ? sec.kind : "experience"],
      items: (sec.items ?? []).map((item) => {
        const bullets = (item.bullets ?? []).map((b) => b.trim()).filter(Boolean);
        const paragraph = item.paragraph?.trim() || bulletsToParagraph(bullets);
        return {
          organization: item.organization ?? "",
          location: item.location ?? "",
          role: item.role ?? "",
          period: item.period ?? "",
          bullets: bullets.length ? bullets : paragraphToBullets(paragraph),
          paragraph,
        };
      }),
    }));
  } else if (raw.experiences && raw.experiences.length > 0) {
    sections = [
      {
        kind: "experience",
        title: labels.sections.experience,
        items: raw.experiences.map((exp) => {
          const bullets = (exp.bullets ?? []).map((b) => b.trim()).filter(Boolean);
          const paragraph = exp.paragraph?.trim() || bulletsToParagraph(bullets);
          return {
            organization: exp.company ?? "",
            location: exp.location ?? "",
            role: exp.position ?? "",
            period: exp.period ?? "",
            bullets,
            paragraph,
          };
        }),
      },
    ];
  }

  const si = raw.skills_interests;
  const legacyHard = raw.hard_skills ?? [];
  const legacySoft = raw.soft_skills ?? [];
  const legacyCerts = (raw.certifications ?? []).map((c) =>
    c.detail ? `${c.name} (${c.detail})` : c.name,
  );

  const skills_interests: CvSkillsInterests = si
    ? {
        technical_after_education: Boolean(si.technical_after_education),
        technical: si.technical ?? [],
        language: si.language ?? [],
        laboratory: si.laboratory ?? [],
        certifications: si.certifications ?? [],
        interests: si.interests ?? [],
      }
    : {
        technical_after_education: false,
        technical: [...legacyHard, ...legacySoft].filter(Boolean),
        language: [],
        laboratory: [],
        certifications: legacyCerts.filter(Boolean),
        interests: [],
      };

  return {
    language,
    format,
    name: raw.name ?? "",
    contact: {
      email: raw.contact?.email ?? "",
      phone: raw.contact?.phone ?? "",
      location: raw.contact?.location ?? "",
      linkedin: raw.contact?.linkedin ?? "",
      portfolio: raw.contact?.portfolio ?? "",
    },
    education,
    sections,
    skills_interests,
    ...(raw.summary?.trim() ? { legacySummary: raw.summary.trim() } : {}),
  };
}
