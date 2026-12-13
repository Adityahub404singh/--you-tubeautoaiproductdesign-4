
"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";

import {
  applyPageCustomization,
  splitTypographyProps,
  usePageTypography,
  type LandingPageCustomization,
  type PageTypographyProps,
  type PageTypographyRecipe,
} from "./pageTypography";

import {
  BESTSELLERS_TYPOGRAPHY,
  COMPLETE_SHELF_TYPOGRAPHY,
  KAGE_TYPOGRAPHY,
  SYLVA_TYPOGRAPHY,
} from "./pageRecipes";

/* -------------------------------------------------------
   Types
------------------------------------------------------- */

export type LandingPageFrameProps = {
  className?: string;
  sourceUrl: string;
  srcDoc?: string;
  style?: CSSProperties;
  title: string;
  customization?: LandingPageCustomization;
  onReady?: () => void;
  onError?: () => void;
};

export type LandingPageProps = Omit<
  LandingPageFrameProps,
  "sourceUrl" | "title" | "customization"
>;

type FrameStatus = "loading" | "ready" | "error";

const FRAME_SANDBOX =
  "allow-downloads allow-forms allow-modals allow-popups allow-same-origin allow-scripts allow-top-navigation-by-user-activation";

/* -------------------------------------------------------
   Shared frame
------------------------------------------------------- */

export function LandingPageFrame({
  className = "",
  customization,
  sourceUrl,
  srcDoc,
  style,
  title,
  onReady,
  onError,
}: LandingPageFrameProps) {
  const frameRef = useRef<HTMLIFrameElement>(null);

  const [status, setStatus] = useState<FrameStatus>("loading");
  const [reloadKey, setReloadKey] = useState(0);

  const applyCustomization = useCallback(() => {
    applyPageCustomization(frameRef.current, customization);
  }, [customization]);

  useEffect(() => {
    applyCustomization();
  }, [applyCustomization]);

  useEffect(() => {
    setStatus("loading");
  }, [sourceUrl, srcDoc, reloadKey]);

  const handleLoad = useCallback(() => {
    applyCustomization();
    setStatus("ready");
    onReady?.();
  }, [applyCustomization, onReady]);

  const handleError = useCallback(() => {
    setStatus("error");
    onError?.();
  }, [onError]);

  const retry = useCallback(() => {
    setStatus("loading");
    setReloadKey((value) => value + 1);
  }, []);

  return (
    <div
      className={[
        "threeui-background",
        "landing-page-frame",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-state={status}
      aria-busy={status === "loading"}
      style={{
        position: "relative",
        isolation: "isolate",
        overflow: "hidden",
        width: "100%",
        minWidth: 0,
        background: "#080808",
        pointerEvents: "auto",
        ...style,
      }}
    >
      <iframe
        key={reloadKey}
        ref={frameRef}
        title={title}
        src={srcDoc !== undefined ? undefined : sourceUrl}
        srcDoc={srcDoc}
        sandbox={FRAME_SANDBOX}
        loading="eager"
        allow="autoplay; fullscreen"
        referrerPolicy="strict-origin-when-cross-origin"
        onLoad={handleLoad}
        onError={handleError}
        style={{
          position: "absolute",
          inset: 0,
          display: "block",
          width: "100%",
          height: "100%",
          border: 0,
          background: "#080808",
        }}
      />

      {status === "error" && (
        <div
          className="landing-page-frame__error"
          role="alert"
          style={{
            position: "absolute",
            inset: 0,
            zIndex: 10,
            display: "grid",
            placeContent: "center",
            justifyItems: "center",
            gap: "14px",
            padding: "24px",
            textAlign: "center",
            color: "#eee",
            background: "#080808",
          }}
        >
          <span
            style={{
              color: "#e0231c",
              fontSize: "11px",
              letterSpacing: "0.2em",
              textTransform: "uppercase",
            }}
          >
            Experience unavailable
          </span>

          <p style={{ maxWidth: "420px", lineHeight: 1.7 }}>
            The landing page could not be loaded. Check your connection
            and try again.
          </p>

          <button
            type="button"
            onClick={retry}
            style={{
              padding: "12px 22px",
              border: "1px solid #e0231c",
              background: "transparent",
              color: "#fff",
              cursor: "pointer",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            Retry experience
          </button>
        </div>
      )}
    </div>
  );
}

/* -------------------------------------------------------
   Typography-aware page wrapper
------------------------------------------------------- */

type TypographyPageProps = LandingPageProps &
  PageTypographyProps & {
    recipe: PageTypographyRecipe;
    title: string;
    sourceUrl: string;
  };

function TypographyPage({
  recipe,
  title,
  sourceUrl,
  ...props
}: TypographyPageProps) {
  const [type, frame] = splitTypographyProps(props);

  const customization = usePageTypography(recipe, type);

  return (
    <LandingPageFrame
      {...frame}
      customization={customization}
      title={title}
      sourceUrl={sourceUrl}
    />
  );
}

/* -------------------------------------------------------
   Kage — YouTubeAuto.ai main experience
------------------------------------------------------- */

export function KageLandingPage(
  props: LandingPageProps & PageTypographyProps
) {
  return (
    <TypographyPage
      {...props}
      recipe={KAGE_TYPOGRAPHY}
      title="YouTubeAuto.ai — Your next video, already in motion"
      sourceUrl="/landing-pages/kage.html"
    />
  );
}

/* -------------------------------------------------------
   Other ThreeUI landing pages
------------------------------------------------------- */

export function CompleteShelfLandingPage(
  props: LandingPageProps & PageTypographyProps
) {
  return (
    <TypographyPage
      {...props}
      recipe={COMPLETE_SHELF_TYPOGRAPHY}
      title="Working Volumes — Seven Tools for Making"
      sourceUrl="/landing-pages/complete-shelf-v2.html"
    />
  );
}

export function BestsellersBookShowcase(
  props: LandingPageProps & PageTypographyProps
) {
  return (
    <TypographyPage
      {...props}
      recipe={BESTSELLERS_TYPOGRAPHY}
      title="Field Manuals — Tools for Thought"
      sourceUrl="/landing-pages/bestsellers-book-showcase.html"
    />
  );
}

export function MengToSketchbookLandingPage(
  props: LandingPageProps
) {
  return (
    <LandingPageFrame
      {...props}
      title="Meng To — Singapore Sketchbook"
      sourceUrl="/landing-pages/meng-to-sketchbook.html"
    />
  );
}

export function SylvaHero(
  props: LandingPageProps & PageTypographyProps
) {
  return (
    <TypographyPage
      {...props}
      recipe={SYLVA_TYPOGRAPHY}
      title="Sylva — Into the living world"
      sourceUrl="/landing-pages/inner-green-3d.html"
    />
  );
}
