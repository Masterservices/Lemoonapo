// Pays de l'adresse IP de l'utilisateur, donné par Vercel (en-tête x-vercel-ip-country).
// Avec un VPN en Allemagne, la réponse est {"pays":"DE"} : l'app affiche alors les prix relevés pour l'Allemagne.
export const config = { runtime: "edge" };

export default function handler(request) {
  const pays = (request.headers.get("x-vercel-ip-country") || "").toUpperCase();
  return new Response(JSON.stringify({ pays: /^[A-Z]{2}$/.test(pays) ? pays : null }), {
    headers: { "content-type": "application/json", "cache-control": "no-store" },
  });
}
