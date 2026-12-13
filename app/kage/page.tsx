import { KageLandingPage } from "@/src/shaders/landing-pages/LandingPages";
export default function KageShowcasePage() {
  return <main style={{ width: "100%", minHeight: "100dvh", background: "#080808" }}><KageLandingPage headingFont="onest" bodyFont="onest" headingWeight="400" bodyWeight="300" primaryColor="#20d6c2" headingSize={46} bodySize={17} headingLetterSpacing={-0.012} style={{ width: "100%", height: "100dvh", minHeight: "100vh" }} /></main>;
}
