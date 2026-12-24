// Le client MCP de l’assistant : connecté une fois au serveur MCP d’Orvanne, il lit la liste de ses outils et les appelle.
import { Client, StreamableHTTPClientTransport } from "@modelcontextprotocol/client";

if (!process.env.MCP_ORVANNE_URL) throw new Error("Variable MCP_ORVANNE_URL absente : copiez .env.example en .env");
const ADRESSE = new URL(process.env.MCP_ORVANNE_URL);
const JETON = process.env.MCP_ORVANNE_JETON;
if (!JETON) throw new Error("Variable MCP_ORVANNE_JETON absente : voir .env.example");

// Le SDK attend soixante secondes par défaut. Dix suffisent, et dépassent les cinq que le serveur laisse au SI : sa
// phrase d’erreur a le temps d’arriver.
const DELAI_MS = 10_000;
const EN_PANNE = "Le serveur MCP d'Orvanne ne répond pas : le dossier ne peut pas être lu pour le moment.";

async function connecter(): Promise<Client> {
  const client = new Client(
    { name: "assistant-orvanne", version: "1.0.0" },
    { versionNegotiation: { mode: { pin: "2026-07-28" } } }, // la révision du serveur, et elle seule
  );
  // Le SDK appelle token() avant chaque requête, et écrit l’en-tête Authorization.
  const transport = new StreamableHTTPClientTransport(ADRESSE, { authProvider: { token: async () => JETON } });
  await client.connect(transport, { timeout: DELAI_MS });
  return client;
}

let connexion: Promise<Client> | undefined;
/** Le client, connecté au premier besoin, puis gardé. Une connexion ratée n’est pas gardée : l’appel suivant réessaie. */
function clientMcp(): Promise<Client> {
  connexion ??= connecter().catch((erreur) => {
    connexion = undefined;
    throw erreur;
  });
  return connexion;
}

/** Les outils que le serveur expose, tels qu’il les décrit. */
export async function listerOutils() {
  const client = await clientMcp();
  return (await client.listTools(undefined, { timeout: DELAI_MS })).tools;
}

/** Appelle un outil du serveur. Rend toujours un texte : le résultat, l’erreur de l’outil, ou une phrase fixe. */
export async function appelerOutil(name: string, args: Record<string, unknown>, signal?: AbortSignal): Promise<{ erreur: boolean; texte: string }> {
  try {
    const client = await clientMcp();
    const { content, isError } = await client.callTool({ name, arguments: args }, { timeout: DELAI_MS, signal });
    // Seuls les blocs de texte vont au modèle.
    const texte = content.flatMap((bloc) => (bloc.type === "text" ? [bloc.text] : [])).join("\n");
    return { erreur: isError === true, texte };
  } catch (erreur) {
    if (signal?.aborted) return { erreur: true, texte: EN_PANNE }; // arrêté par l’assistant : rien à signaler
    // Pour le développeur, sans le numéro ni l’adresse ; le modèle et le conseiller lisent la phrase fixe.
    console.error(`Appel MCP impossible : ${(erreur as { code?: string }).code ?? (erreur as Error).name}`);
    return { erreur: true, texte: EN_PANNE };
  }
}

/** Ferme la connexion, s’il y en a une : à la fin du programme. */
export async function fermerMcp() {
  await (await connexion?.catch(() => undefined))?.close();
  connexion = undefined;
}
