import { Navbar } from "@/components/plantmedic/navbar";
import { Hero } from "@/components/plantmedic/hero";
import { Marquee } from "@/components/plantmedic/marquee";
import { DiseaseAtlas } from "@/components/plantmedic/disease-atlas";
import { Process } from "@/components/plantmedic/process";
import { SprayOrNot } from "@/components/plantmedic/spray-or-not";
import { DiseaseForecast } from "@/components/plantmedic/disease-forecast";
import { BeforeAfter } from "@/components/plantmedic/before-after";
import { Detector } from "@/components/plantmedic/detector";
import { ExplainableAI } from "@/components/plantmedic/explainable-ai";
import { TreatmentTimeline } from "@/components/plantmedic/treatment-timeline";
import { MedicineComparator } from "@/components/plantmedic/medicine-comparator";
import { Testimonials } from "@/components/plantmedic/testimonials";
import { Datasets } from "@/components/plantmedic/datasets";
import { Footer } from "@/components/plantmedic/footer";
import { ScrollReveal } from "@/components/plantmedic/scroll-reveal";
import { DiagnosisProvider } from "@/components/plantmedic/diagnosis-context";
import { PlantDoctorChat } from "@/components/plantmedic/plant-doctor-chat";
import { IntroAnimation } from "@/components/plantmedic/intro-animation";

export default function Home() {
  return (
    <DiagnosisProvider>
      <div className="flex min-h-screen flex-col bg-cream">
        {/* Premium cinematic intro — plays once per browser (localStorage). */}
        <IntroAnimation />

        {/* drives all .pm-reveal / .pm-letter entrances */}
        <ScrollReveal />

        <Navbar />

        <main className="relative flex-1">
          {/*
            SECTION ORDER:
            Hero → Diseases we read (DiseaseAtlas) → Three breaths (Process) →
            Diagnose (Detector) → Why did AI predict this? (ExplainableAI) →
            Treatment Timeline (disease-aware) → Medicine Comparator →
            Spray or Not → Disease Forecast →
            other existing sections (BeforeAfter, Testimonials, Datasets).

            Weather recommendation is intentionally AFTER diagnosis — the
            Spray or Not module stays locked until hasDiagnosis == true.
          */}
          <Hero />
          <Marquee />
          <DiseaseAtlas />
          <Process />
          <Detector />
          <ExplainableAI />
          <TreatmentTimeline />
          <MedicineComparator />
          <SprayOrNot />
          <DiseaseForecast />
          <BeforeAfter />
          <Testimonials />
          <Datasets />
        </main>

        <Footer />

        {/* Floating AI Plant Doctor — chat + voice, context-aware to the last diagnosis */}
        <PlantDoctorChat />
      </div>
    </DiagnosisProvider>
  );
}
