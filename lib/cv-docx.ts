import { AlignmentType, BorderStyle, Document, HeadingLevel, Packer, Paragraph, TabStopPosition, TabStopType, TextRun } from "docx";
import type { TailoredCv } from "@/prompts/apply";

export interface Contact {
  name: string;
  phone?: string;
  email?: string;
  linkedin?: string;
  location?: string;
}

const NAVY = "203C68";
const PALE = "EAF0F7";
const FONT = "Georgia";
const run = (text: string, opts: { bold?: boolean; size?: number; italics?: boolean; color?: string } = {}) =>
  new TextRun({ text, font: FONT, size: opts.size ?? 19, bold: opts.bold, italics: opts.italics, color: opts.color ?? "202020" });
const heading = (text: string) => new Paragraph({
  heading: HeadingLevel.HEADING_2,
  keepNext: true,
  spacing: { before: 150, after: 55 },
  border: { bottom: { color: NAVY, space: 3, size: 7, style: BorderStyle.SINGLE } },
  children: [run(text.toUpperCase(), { bold: true, size: 21, color: NAVY })],
});
const bullet = (text: string) => new Paragraph({
  bullet: { level: 0 },
  keepLines: true,
  spacing: { after: 28, line: 235 },
  children: [run(text)],
});
const para = (text: string) => new Paragraph({ spacing: { after: 45, line: 235 }, children: [run(text)] });

/** Clean, ATS-friendly export styled to match the user's Master CV: navy rules, Georgia typography and compact executive layout. */
export function cvDocument(cv: TailoredCv, c: Contact): Document {
  const contactLine = [c.location, c.phone, c.email, c.linkedin].filter(Boolean).join("  |  ");
  const children: Paragraph[] = [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 0, after: 35 }, children: [run(c.name || "Your Name", { bold: true, size: 32, color: NAVY })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 25 }, children: [run(cv.headline, { italics: true, size: 20, color: "555555" })] }),
    ...(contactLine ? [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 95 }, children: [run(contactLine, { size: 17, color: "555555" })] })] : []),
    heading("Professional Summary"),
    para(cv.summary),
  ];

  // Preserve the Master CV's highlighted band using only verified achievements; no new metrics are inferred.
  if (cv.key_achievements.length) {
    children.push(new Paragraph({
      shading: { fill: PALE, color: PALE, type: "clear" },
      alignment: AlignmentType.CENTER,
      spacing: { before: 45, after: 90 },
      indent: { left: 90, right: 90 },
      children: cv.key_achievements.slice(0, 4).flatMap((item, i) => [
        ...(i ? [run("     |     ", { size: 15, color: NAVY })] : []),
        run(item, { bold: true, size: 16, color: NAVY }),
      ]),
    }));
    children.push(heading("Key Achievements"), ...cv.key_achievements.map(bullet));
  }

  if (cv.skills.length) children.push(heading("Core Competencies"), para(cv.skills.join("  •  ")));
  children.push(heading("Professional Experience"));
  for (const e of cv.experience) {
    children.push(
      new Paragraph({
        keepWithNext: true,
        spacing: { before: 80, after: 18 },
        tabStops: [{ type: TabStopType.RIGHT, position: TabStopPosition.MAX }],
        children: [
          run(`${e.role}  |  ${e.company}${e.location ? `, ${e.location}` : ""}`, { bold: true, size: 19 }),
          run(`\\t${e.dates || ""}`, { bold: true, size: 17, color: NAVY }),
        ],
      }),
      ...e.bullets.map(bullet),
    );
  }
  if (cv.tools.length) children.push(heading("Platforms & Tools"), para(cv.tools.join("  ·  ")));
  if (cv.education.length || cv.certifications.length) {
    children.push(heading("Education & Certifications"));
    if (cv.education.length) children.push(...cv.education.map(para));
    if (cv.certifications.length) children.push(...cv.certifications.map(para));
  }
  return new Document({
    creator: c.name || "Candidate",
    title: `${c.name || "Candidate"} CV`,
    description: "Professional curriculum vitae",
    styles: { default: { document: { run: { font: FONT, size: 19, color: "202020" }, paragraph: { spacing: { after: 35 } } } } },
    sections: [{
      properties: { page: { margin: { top: 620, bottom: 620, left: 760, right: 760 } } },
      children,
    }],
  });
}

export function letterDocument(letter: string, c: Contact): Document {
  const header = [c.name, [c.phone, c.email, c.linkedin].filter(Boolean).join(" | ")].filter(Boolean);
  return new Document({
    creator: c.name || "Candidate",
    title: `${c.name || "Candidate"} cover letter`,
    sections: [{
      properties: { page: { margin: { top: 1000, bottom: 1000, left: 1100, right: 1100 } } },
      children: [
        ...header.map((h, i) => new Paragraph({ children: [run(h, { bold: i === 0, size: i === 0 ? 26 : 18 })] })),
        new Paragraph({ spacing: { after: 200 }, children: [] }),
        ...letter.split(/\\n{2,}/).map((p) => new Paragraph({ spacing: { after: 200 }, children: [run(p.replace(/\\n/g, " ").trim(), { size: 21 })] })),
      ],
    }],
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
  return lines.filter((l, i, arr) => !(l === "" && arr[i - 1] === "")).join("\\n").trim();
}
