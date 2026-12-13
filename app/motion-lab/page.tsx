"use client";

import Link from "next/link";
import { ArrowLeft, ArrowUpRight, Play } from "lucide-react";
import { WarpFieldBackground } from "@/src/shaders/warp-field/WarpFieldBackground";
import styles from "./page.module.css";

export default function MotionLabPage() {
  return (
    <main className={styles.page}>
      <header className={styles.header}>
        <Link href="/" className={styles.brand}>
          <span className={styles.mark}><Play size={13} fill="currentColor" /></span>
          YouTubeAuto<span className={styles.dot}>.ai</span>
        </Link>
        <Link href="/" className={styles.back}><ArrowLeft size={15} /> Back to the experience</Link>
      </header>

      <section className={styles.intro}>
        <div className={styles.eyebrow}>MOTION SYSTEMS / 001</div>
        <h1>Make the workflow<br /><em>feel in motion.</em></h1>
        <p>Two motion studies from the YouTubeAuto visual system. The Kage-inspired landing experience remains the main homepage; these scenes live here as supporting brand experiments.</p>
      </section>

      <section className={styles.scene} aria-labelledby="letter-storm-title">
        <div className={styles.sceneCanvas}>
          <WarpFieldBackground variant="letters" speed={15.0} streakOpacity={0.60} tileOpacity={0.90} fov={75} hue={0} saturation={1.00} brightness={1.00} />
        </div>
        <div className={styles.sceneCopy}>
          <div className={styles.eyebrow}>STUDY 01 / LETTER STORM</div>
          <h2 id="letter-storm-title">Ideas in motion.</h2>
          <p>Floating letters and a moving corridor represent the raw ideas, scripts and creative decisions that become a finished video.</p>
          <span className={styles.sceneTag}>160 tumbling glyphs · Three.js r128</span>
        </div>
      </section>

      <section className={styles.scene} aria-labelledby="warp-field-title">
        <div className={styles.sceneCanvas}>
          <WarpFieldBackground variant="streaks" speed={15.0} streakOpacity={0.60} tileOpacity={0.90} fov={75} hue={0} saturation={1.00} brightness={1.00} />
        </div>
        <div className={styles.sceneCopy}>
          <div className={styles.eyebrow}>STUDY 02 / WARP FIELD</div>
          <h2 id="warp-field-title">From creation to publish.</h2>
          <p>Emerald streaks and luminous tiles suggest a connected production pipeline moving from one stage to the next.</p>
          <span className={styles.sceneTag}>400 streaks · 40 luminous tiles · Three.js r128</span>
        </div>
      </section>

      <footer className={styles.footer}>
        <span>YOUTUBEAUTO.AI / MOTION LAB</span>
        <Link href="/signup">Start creating free <ArrowUpRight size={15} /></Link>
      </footer>
    </main>
  );
}
