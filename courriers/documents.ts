// Le texte d’un PDF, avec unpdf : tout le texte, page après page, et les pages qui n’en ont pas.
// Un PDF arrive de l’extérieur : on lit ses octets soi-même, et on borne ce qu’il peut coûter.
import { extractText, getDocumentProxy, inspectPages } from "unpdf";

/** Un courrier tient en quelques pages : au-delà, on refuse le document plutôt que de tout lire. */
export const PAGES_MAX = 20;

export type Pdf = { texte: string; pages: number; pagesSansTexte: number[] };

/** Le texte d’un PDF, son nombre de pages, et les pages sans texte (une image seule : un scan). */
export async function lirePdf(octets: Uint8Array): Promise<Pdf> {
  // PDF.js garde les octets pour lui : ils ne servent qu’une fois. Le document ouvert sert à tout.
  const pdf = await getDocumentProxy(octets);
  try {
    if (pdf.numPages > PAGES_MAX) throw new PdfTropLong(pdf.numPages);
    // mergePages : un seul texte, les pages bout à bout, retours à la ligne compris.
    const { text } = await extractText(pdf, { mergePages: true });
    // Pour chaque page : les caractères du texte, et la part de la page couverte par des images.
    const { pages } = await inspectPages(pdf);
    // La règle du README d’unpdf : moins de 20 caractères visibles et plus de 80 % d’image.
    const pagesSansTexte = pages
      .map((page, i) => ({ ...page, numero: i + 1 }))
      .filter((page) => page.textLength - page.invisibleTextLength < 20 && page.imageCoverage > 0.8)
      .map((page) => page.numero);
    return { texte: text, pages: pdf.numPages, pagesSansTexte };
  } finally {
    await pdf.loadingTask.destroy(); // sinon, le document reste ouvert en mémoire
  }
}

/** Des pages sans texte : un scan, que ce programme ne sait pas lire. */
export class PdfSansTexte extends Error {
  pages: number[];
  constructor(pages: number[]) {
    super(`pages sans texte : ${pages.join(", ")}`);
    this.pages = pages;
  }
}

/** Plus de pages qu’un courrier n’en compte. */
export class PdfTropLong extends Error {
  pages: number;
  constructor(pages: number) {
    super(`${pages} pages`);
    this.pages = pages;
  }
}

/** Une extension que le programme ne lit pas. */
export class FormatInconnu extends Error {}
