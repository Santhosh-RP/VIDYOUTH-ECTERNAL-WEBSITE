import type { Metadata } from "next";
import CinematicPrototype from "./CinematicPrototype";

// Prototype of the cinematic 3D redesign - kept out of search results.
export const metadata: Metadata = {
  title: "Vidyouth — Cinematic prototype",
  robots: { index: false, follow: false },
};

export default function CinematicPage() {
  return <CinematicPrototype />;
}
