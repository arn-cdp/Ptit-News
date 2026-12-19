import type { MetadataRoute } from "next";

// Manifeste de l'appli : nom et icônes utilisés quand on l'installe
// sur l'écran d'accueil d'un téléphone (Android surtout ; l'iPhone prend apple-icon.png).
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "P’tit News",
    short_name: "P’tit News",
    description: "Le petit journal de la famille.",
    lang: "fr",
    start_url: "/",
    display: "standalone",
    background_color: "#FBF6EE",
    theme_color: "#FBF6EE",
    icons: [
      { src: "/icones/icone-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icones/icone-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icones/icone-masquable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
