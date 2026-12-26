import { Suspense } from "react";
import Hero from "@/components/Hero";
import FeatureStrip from "@/components/FeatureStrip";
import About from "@/components/About";
import Academics from "@/components/Academics";
import BibliotecaVirtual from "@/components/BibliotecaVirtual";
import News from "@/components/News";
import ContactBand from "@/components/ContactBand";

export default function Home() {
  return (
    <main>
      <Hero />
      <FeatureStrip />
      <About />
      <Academics />
      <BibliotecaVirtual />
      <Suspense
        fallback={null}
      >
        <News />
      </Suspense>
      <ContactBand />
    </main>
  );
}
