import type { Metadata } from "next";
import CinematicSite from "./CinematicSite";

// Cinematic 3D version of the site - kept out of search results until it
// replaces the homepage.
export const metadata: Metadata = {
  title: "Vidyouth Intelligence — Empowering the Future of Semiconductor Talent",
  robots: { index: false, follow: false },
};

export default function CinematicPage() {
  return <CinematicSite />;
}
