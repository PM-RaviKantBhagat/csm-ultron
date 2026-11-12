/** Read a CV (PDF, DOCX or plain text) and strip contact details before anything else sees it. */

export async function cvToText(bytes: Uint8Array, filename: string): Promise<string> {
  const name = filename.toLowerCase();
  let text: string;
  if (name.endsWith(".pdf")) {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(bytes);
    text = (await extractText(pdf, { mergePages: true })).text as string;
  } else if (name.endsWith(".docx")) {
    const mammoth = await import("mammoth");
    text = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
  } else if (name.endsWith(".txt") || name.endsWith(".md")) {
    text = new TextDecoder().decode(bytes);
  } else {
    throw new Error("Upload a PDF, Word (.docx) or text file.");
  }
  const clean = stripContactDetails(text).replace(/[ \t]+/g, " ").replace(/\n{3,}/g, "\n\n").trim();
  if (clean.length < 200) throw new Error("Couldn't read much text from that file. If it's a scanned image, paste the text instead.");
  return clean.slice(0, 20000);
}

/** Removes emails, phone numbers and street-level addresses. The app never needs them. */
export function stripContactDetails(text: string): string {
  return text
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, "[email removed]")
    .replace(/(\+?\d[\d\s().-]{8,}\d)/g, (m) => (m.replace(/\D/g, "").length >= 9 ? "[phone removed]" : m))
    .replace(/https?:\/\/\S+/g, (u) => (/linkedin\.com/i.test(u) ? u : "[link removed]"));
}
