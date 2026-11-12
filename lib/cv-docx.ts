import { AlignmentType, Document, HeadingLevel, Packer, Paragraph, TextRun } from "docx";
import type { TailoredCv } from "@/prompts/apply";

export interface Contact {
  name: string;
  phone?: string;
  email?: string;
  linkedin?: string;
  location?: string;
}

const FONT = "Calibri";
const run = (text: string, opts: { bold?: boolean; size?: number; italics?: boolean } = {}) => new TextRun({ text, font: FONT, size: opts.size ?? 21, bold: opts.bold, italics: opts.italics });
const heading = (text: string) => new Paragraph({ heading: HeadingLevel.HEADING_2, spacing: { before: 220, after: 80 }, children: [run(text.toUpperCase(), { bold: true, size: 22 })] });
const bullet = (text: string) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 40 }, children: [run(text)] });
const para = (text: string) => new Paragraph({ spacing: { after: 80 }, children: [run(text)] });

/** ATS-friendly, single-column Word CV: standard headings, no tables or images. */
export function cvDocument(cv: TailoredCv, c: Contact): Document {
  const contactLine = [c.location, c.phone, c.email, c.linkedin].filter(Boolean).join(" | ");
  const children: Paragraph[] = [
    new Paragraph({ alignment: AlignmentType.CENTER, children: [run(c.name || "Your Name", { bold: true, size: 32 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 40 }, children: [run(cv.headline, { size: 22 })] }),
    ...(contactLine ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 120 }, children: [run(contactLine, { size: 19 })] })] : []),
    heading("Professional Summary"),
    para(cv.summary),
  ];
  if (cv.key_achievements.length) children.push(heading("Key Achievements"), ...cv.key_achievements.map(bullet));
  if (cv.skills.length) children.push(heading("Core Competencies"), para(cv.skills.join(" • ")));
  children.push(heading("Professional Experience"));
  for (const e of cv.experience) {
    children.push(
      new Paragraph({ spacing: { before: 120, after: 20 }, children: [run(`${e.role} | ${e.company}${e.location ? `, ${e.location}` : ""}`, { bold: true }), run(e.dates ? `   ${e.dates}` : "", { italics: true })] }),
      ...e.bullets.map(bullet),
    );
  }
  if (cv.tools.length) children.push(heading("Platforms & Tools"), para(cv.tools.join(" · ")));
  if (cv.education.length) children.push(heading("Education"), ...cv.education.map(para));
  if (cv.certifications.length) children.push(heading("Certifications"), ...cv.certifications.map(para));
  return new Document({ creator: "CSM Ultron", title: `${c.name} CV`, sections: [{ properties: { page: { margin: { top: 720, bottom: 720, left: 860, right: 860 } } }, children }] });
}

export function letterDocument(letter: string, c: Contact): Document {
  const header = [c.name, [c.phone, c.email, c.linkedin].filter(Boolean).join(" | ")].filter(Boolean);
  return new Document({
    creator: "CSM Ultron",
    title: `${c.name} cover letter`,
    sections: [
      {
        properties: { page: { margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } },
        children: [
          ...header.map((h, i) => new Paragraph({ children: [run(h, { bold: i === 0, size: i === 0 ? 26 : 20 })] })),
          new Paragraph({ spacing: { after: 200 }, children: [] }),
          ...letter.split(/\n{2,}/).map((p) => new Paragraph({ spacing: { after: 200 }, children: [run(p.replace(/\n/g, " ").trim(), { size: 22 })] })),
        ],
      },
    ],
  });
}

export async function downloadDocx(doc: Document, filename: string) {
  const blob = await Packer.toBlob(doc);
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** Plain text CV for pasting into application forms. */
export function cvPlainText(cv: TailoredCv, c: Contact): string {
  const lines = [c.name, cv.headline, [c.location, c.phone, c.email, c.linkedin].filter(Boolean).join(" | "), "", "PROFESSIONAL SUMMARY", cv.summary, ""];
  if (cv.key_achievements.length) lines.push("KEY ACHIEVEMENTS", ...cv.key_achievements.map((a) => `- ${a}`), "");
  if (cv.skills.length) lines.push("CORE COMPETENCIES", cv.skills.join(" • "), "");
  lines.push("PROFESSIONAL EXPERIENCE");
  for (const e of cv.experience) lines.push(`${e.role} | ${e.company}${e.location ? `, ${e.location}` : ""} | ${e.dates}`, ...e.bullets.map((b) => `- ${b}`), "");
  if (cv.tools.length) lines.push("PLATFORMS & TOOLS", cv.tools.join(" · "), "");
  if (cv.education.length) lines.push("EDUCATION", ...cv.education, "");
  if (cv.certifications.length) lines.push("CERTIFICATIONS", ...cv.certifications);
  return lines.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\n").trim();
}
