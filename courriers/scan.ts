// Les pages d’un PDF scanné, rendues en images par unpdf et @napi-rs/canvas, en mémoire, sans fichier.
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { getDocumentProxy, renderPageAsImage } from "unpdf";

const canvas = () => import("@napi-rs/canvas");

/** La voie image ne lit qu’une page par requête : le message porte le nombre de pages du scan. */
export class TropDePages extends Error {}

/** Chaque page en PNG, à l’échelle donnée : 300 / 72 pour 300 points par pouce. */
export async function pagesEnImages(octets: Uint8Array, echelle: number): Promise<Uint8Array[]> {
  const pdf = await getDocumentProxy(octets);
  try {
    const images: Uint8Array[] = [];
    for (let n = 1; n <= pdf.numPages; n++) {
      images.push((await renderPageAsImage(pdf, n, { canvasImport: canvas, scale: echelle })) as Uint8Array);
    }
    return images;
  } finally {
    await pdf.loadingTask.destroy(); // comme dans documents.ts : le document ne reste pas en mémoire
  }
}

/** Une page en JPEG, 1 540 pixels sur son plus grand côté : assez pour le modèle, qui la réduit encore. */
export async function pageEnJpeg(octets: Uint8Array, numero = 1): Promise<Uint8Array> {
  const pdf = await getDocumentProxy(octets);
  try {
    const { width, height } = (await pdf.getPage(numero)).getViewport({ scale: 1 });
    const taille = width >= height ? { width: 1540 } : { height: 1540 };
    return (await renderPageAsImage(pdf, numero, { canvasImport: canvas, format: "jpeg", quality: 0.85, ...taille })) as Uint8Array;
  } finally {
    await pdf.loadingTask.destroy();
  }
}

/** L’image tournée de l’angle donné, dans le sens des aiguilles d’une montre (90, 180 ou 270). */
export async function tourner(image: Uint8Array, angle: number): Promise<Uint8Array> {
  const source = await loadImage(image);
  const quart = angle % 180 !== 0; // à 90 ou 270, la largeur et la hauteur s’échangent
  const toile = createCanvas(quart ? source.height : source.width, quart ? source.width : source.height);
  const g = toile.getContext("2d");
  g.translate(toile.width / 2, toile.height / 2);
  g.rotate((angle * Math.PI) / 180);
  g.drawImage(source, -source.width / 2, -source.height / 2);
  return toile.encode("png");
}
