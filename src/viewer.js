import {
  exportToSvg,
  convertToExcalidrawElements,
} from "@excalidraw/excalidraw";

// ---------------------------------------------------------------------------
// Constants
// ---------------------------------------------------------------------------

const EXPORT_PADDING = 20;
const LERP_SPEED = 0.06;

// ---------------------------------------------------------------------------
// Camera / viewport state
// ---------------------------------------------------------------------------

let animatedVP = null;
let targetVP = null;
let cameraActive = false;
let cameraRafId = null;

// ---------------------------------------------------------------------------
// Render generation counter (discard stale async renders)
// ---------------------------------------------------------------------------

let renderGeneration = 0;

// Keep a reference to currently revealed elements so camera can recompute bounds
let currentRevealedElements = [];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

function computeSceneBounds(elements) {
  let minX = Infinity;
  let minY = Infinity;
  for (const el of elements) {
    if (el.x != null) {
      minX = Math.min(minX, el.x);
      minY = Math.min(minY, el.y);
      if (el.points && Array.isArray(el.points)) {
        for (const pt of el.points) {
          minX = Math.min(minX, el.x + pt[0]);
          minY = Math.min(minY, el.y + pt[1]);
        }
      }
    }
  }
  return {
    minX: isFinite(minX) ? minX : 0,
    minY: isFinite(minY) ? minY : 0,
  };
}

function getAdaptiveDelay(totalCount) {
  if (totalCount < 20) return 150;
  if (totalCount <= 40) return 100;
  if (totalCount <= 80) return 60;
  return 30;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function prepareElements(rawElements) {
  const withDefaults = rawElements.map((el) =>
    el.label
      ? { ...el, label: { textAlign: "center", verticalAlign: "middle", ...el.label } }
      : el
  );

  const converted = convertToExcalidrawElements(withDefaults, {
    regenerateIds: false,
  });

  return converted.map((el) =>
    el.type === "text" ? { ...el, fontFamily: 1 } : el
  );
}

// ---------------------------------------------------------------------------
// Camera LERP animation loop
// ---------------------------------------------------------------------------

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function startCameraLoop() {
  if (cameraRafId != null) return;

  function tick() {
    if (!cameraActive || !animatedVP || !targetVP) {
      cameraRafId = null;
      return;
    }

    const dx = Math.abs(targetVP.x - animatedVP.x);
    const dy = Math.abs(targetVP.y - animatedVP.y);
    const dw = Math.abs(targetVP.width - animatedVP.width);
    const dh = Math.abs(targetVP.height - animatedVP.height);

    if (dx < 0.5 && dy < 0.5 && dw < 0.5 && dh < 0.5) {
      animatedVP.x = targetVP.x;
      animatedVP.y = targetVP.y;
      animatedVP.width = targetVP.width;
      animatedVP.height = targetVP.height;
      applyCameraViewBox();
      cameraRafId = null;
      return;
    }

    animatedVP.x = lerp(animatedVP.x, targetVP.x, LERP_SPEED);
    animatedVP.y = lerp(animatedVP.y, targetVP.y, LERP_SPEED);
    animatedVP.width = lerp(animatedVP.width, targetVP.width, LERP_SPEED);
    animatedVP.height = lerp(animatedVP.height, targetVP.height, LERP_SPEED);

    applyCameraViewBox();
    cameraRafId = requestAnimationFrame(tick);
  }

  cameraRafId = requestAnimationFrame(tick);
}

function applyCameraViewBox() {
  const svgContainer = document.getElementById("svg-container");
  if (!svgContainer) return;
  const svg = svgContainer.querySelector("svg");
  if (!svg || !animatedVP) return;

  const bounds = computeSceneBounds(currentRevealedElements);
  const vbX = animatedVP.x - bounds.minX + EXPORT_PADDING;
  const vbY = animatedVP.y - bounds.minY + EXPORT_PADDING;
  svg.setAttribute(
    "viewBox",
    `${vbX} ${vbY} ${animatedVP.width} ${animatedVP.height}`
  );
}

// ---------------------------------------------------------------------------
// SVG Rendering — no blink: swap child atomically via replaceChild
// ---------------------------------------------------------------------------

async function renderSvgPreview(revealedElements) {
  const gen = ++renderGeneration;
  currentRevealedElements = revealedElements;

  const converted = prepareElements(revealedElements);

  let svg;
  try {
    svg = await exportToSvg({
      elements: converted,
      appState: { viewBackgroundColor: "transparent", exportBackground: false },
      files: null,
      exportPadding: EXPORT_PADDING,
      skipInliningFonts: true,
    });
  } catch (err) {
    console.warn("[Excalidraw] exportToSvg failed:", err);
    return;
  }

  // Discard if a newer render has started
  if (gen !== renderGeneration) return;

  const svgContainer = document.getElementById("svg-container");
  if (!svgContainer) return;

  // Style SVG to fill container
  svg.style.width = "100%";
  svg.style.height = "100%";
  svg.removeAttribute("width");
  svg.removeAttribute("height");

  // Atomic swap — no blank frame
  const existing = svgContainer.querySelector("svg");
  if (existing) {
    svgContainer.replaceChild(svg, existing);
  } else {
    svgContainer.appendChild(svg);
  }

  // If camera is active, apply the current viewport as viewBox
  if (cameraActive && animatedVP) {
    applyCameraViewBox();
  }
}

// ---------------------------------------------------------------------------
// Main animation pipeline — stays on SVG view (no broken editor switch)
// ---------------------------------------------------------------------------

async function animateElements(allElements) {
  const count = allElements.length;
  window.__updateStatus("Starting animation (" + count + " elements)...");

  const placeholder = document.getElementById("placeholder");
  const svgContainer = document.getElementById("svg-container");
  if (placeholder) placeholder.style.display = "none";
  if (svgContainer) svgContainer.style.display = "block";

  const delay = getAdaptiveDelay(count);
  const batchRender = count > 20;

  const revealed = [];

  // Reset camera state
  cameraActive = false;
  animatedVP = null;
  targetVP = null;

  for (let i = 0; i < allElements.length; i++) {
    const el = allElements[i];

    if (el.type === "cameraUpdate" || el.type === "viewportUpdate") {
      const vp = {
        x: el.x ?? 0,
        y: el.y ?? 0,
        width: el.width ?? 800,
        height: el.height ?? 600,
      };
      targetVP = vp;
      if (!animatedVP) {
        animatedVP = { ...vp };
      }
      cameraActive = true;
      startCameraLoop();
      window.__updateStatus("Camera moving...");
      await sleep(delay * 3);
      continue;
    }

    revealed.push(el);

    const shouldRender = !batchRender || i % 2 === 0 || i === allElements.length - 1;
    if (shouldRender) {
      await renderSvgPreview([...revealed]);
    }

    if (revealed.length % 5 === 0 || revealed.length === 1) {
      window.__updateStatus("Drawing " + revealed.length + "/" + count + "...");
    }
    await sleep(delay);
  }

  // Final clean render
  if (revealed.length > 0) {
    await renderSvgPreview([...revealed]);
  }

  // Stop camera animation
  cameraActive = false;
  if (cameraRafId != null) {
    cancelAnimationFrame(cameraRafId);
    cameraRafId = null;
  }

  window.__updateStatus("Drawing complete!");
}

// ---------------------------------------------------------------------------
// Signal ready
// ---------------------------------------------------------------------------

console.log("[Excalidraw] Library loaded");
window.__updateStatus("Excalidraw library loaded");
window.__onExcalidrawReady(animateElements);
