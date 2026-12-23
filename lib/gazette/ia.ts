import Anthropic from "@anthropic-ai/sdk";

// Accès à Claude pour la gazette. La clé reste côté serveur (ANTHROPIC_API_KEY).
// Journaux : durée, jetons et coût estimé seulement, jamais de contenu de la famille.

export function modele() {
  return process.env.GAZETTE_IA_MODELE || "claude-opus-5-6";
}

// Prix en dollars par million de jetons (entrée, sortie), d'après la page Pricing
const PRIX: Record<string, [number, number]> = {
  "claude-opus-5-6": [4, 20],
  "claude-sonnet-5-6": [2, 10],
  "claude-fable-5-2": [8, 40],
};

export type Usage = { entree: number; sortie: number; cout: number; duree: number };

export function coutDe(model: string, usage: Anthropic.Usage) {
  const [e, s] = PRIX[model] ?? PRIX["claude-opus-5-6"];
  const entree =
    usage.input_tokens + (usage.cache_creation_input_tokens ?? 0) * 1.25 + (usage.cache_read_input_tokens ?? 0) * 0.05;
  return (entree * e + usage.output_tokens * s) / 1_000_000;
}

let client: Anthropic | null = null;
function claude() {
  client ??= new Anthropic({ maxRetries: 2 });
  return client;
}

export class ErreurIA extends Error {}

// Une panne de l'API Claude, en phrase claire pour l'écran (L4-13). null si ce n'en est pas une.
export function messagePanneIA(erreur: unknown): string | null {
  if (erreur instanceof Anthropic.APIConnectionError) return "L’IA est injoignable pour l’instant. Réessaie dans quelques minutes.";
  if (!(erreur instanceof Anthropic.APIError)) return null;
  if (erreur.status === 401 || erreur.status === 403)
    return "La clé de l’IA est refusée : vérifie ANTHROPIC_API_KEY sur Vercel.";
  if (erreur.status === 400 && /credit|billing/i.test(erreur.message))
    return "Le crédit de l’IA est épuisé : recharge le compte Anthropic, puis reprends l’étape.";
  if (erreur.status === 429) return "Trop de demandes envoyées à l’IA. Attends une minute, puis reprends l’étape.";
  if (erreur.status !== undefined && erreur.status >= 500)
    return "L’IA est surchargée pour l’instant. Reprends l’étape dans quelques minutes.";
  return null;
}

// Une requête à Claude qui doit renvoyer du JSON selon un schéma.
// Le JSON n'est pas garanti sur les modèles récents : on vérifie la raison d'arrêt,
// et le code qui appelle vérifie et répare toujours le contenu.
export async function demanderJson<T>(options: {
  etape: string;
  system: string;
  contenu: Anthropic.ContentBlockParam[];
  schema: Record<string, unknown>;
  maxTokens: number;
  effort?: "low" | "medium" | "high" | "xhigh";
}): Promise<{ resultat: T; usage: Usage }> {
  const debut = Date.now();
  const model = modele();
  const message = await claude()
    .messages.stream({
      model,
      max_tokens: options.maxTokens,
      system: options.system,
      messages: [{ role: "user", content: options.contenu }],
      output_config: { effort: options.effort ?? "high", format: { type: "json_schema", schema: options.schema } },
    })
    .finalMessage();

  const usage: Usage = {
    entree: message.usage.input_tokens,
    sortie: message.usage.output_tokens,
    cout: coutDe(model, message.usage),
    duree: Date.now() - debut,
  };
  console.log(
    `[gazette/${options.etape}] ${usage.duree} ms, ${usage.entree} jetons en entrée, ${usage.sortie} en sortie, ≈ ${usage.cout.toFixed(3)} $, arrêt : ${message.stop_reason}`
  );

  if (message.stop_reason !== "end_turn") {
    throw new ErreurIA(
      message.stop_reason === "refusal"
        ? "L’IA a refusé de traiter ce mois."
        : "La réponse de l’IA est incomplète. Réessaie cette étape."
    );
  }
  const texte = [...message.content].reverse().find((b) => b.type === "text");
  try {
    return { resultat: JSON.parse(texte?.type === "text" ? texte.text : "") as T, usage };
  } catch {
    throw new ErreurIA("La réponse de l’IA n’a pas pu être lue. Réessaie cette étape.");
  }
}
