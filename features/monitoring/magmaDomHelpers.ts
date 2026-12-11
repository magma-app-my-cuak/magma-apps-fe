import L from "leaflet";
import { isValidCoordinatePair } from "@/lib/geo/distanceCalc";
import { getHazardPalette } from "@/features/monitoring/leafletDomHelpers";
import type { MagmaVolcanoItem } from "@/types/magma";

export {
  buildEarthquakePopup,
  createEarthquakeIcon,
  syncCheckedLocationGroup,
  syncEarthquakeGroup,
} from "./magmaExtraDomHelpers";

const SVG_NS = "http://www.w3.org/2000/svg";

function makeEl<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  styles: Partial<CSSStyleDeclaration>,
  text?: string
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  Object.assign(el.style, styles);
  if (text !== undefined) el.textContent = text;
  return el;
}

function makeSvgNode(tag: string, attrs: Record<string, string>): SVGElement {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
  return node;
}

function createVolcanoSvg(color: string, size: number): SVGElement {
  const svg = makeSvgNode("svg", {
    viewBox: "0 0 24 24",
    width: String(size),
    height: String(size),
    "aria-hidden": "true",
  });
  svg.appendChild(makeSvgNode("path", { d: "M3 20L9.5 8H14.5L21 20H3Z", fill: color }));
  svg.appendChild(
    makeSvgNode("path", {
      d: "M10.5 6C10.5 4.6 11.7 3.5 13.2 3.5C14.3 3.5 15.2 4.1 15.6 5",
      fill: "none",
      stroke: color,
      "stroke-width": "1.8",
      "stroke-linecap": "round",
    })
  );
  return svg;
}

function createPill(text: string, color: string, backgroundColor: string): HTMLSpanElement {
  return makeEl(
    "span",
    {
      display: "inline-block",
      fontSize: "10px",
      fontWeight: "700",
      color,
      backgroundColor,
      padding: "1px 6px",
      borderRadius: "9999px",
    },
    text
  );
}

function getVolcanoStatusTitle(level: MagmaVolcanoItem["statusLevel"]): string {
  switch (level) {
    case 4:
      return "Level IV (Awas)";
    case 3:
      return "Level III (Siaga)";
    case 2:
      return "Level II (Waspada)";
    case 1:
    default:
      return "Level I (Normal)";
  }
}

export function createRealVolcanoIcon(
  volcano: MagmaVolcanoItem,
  isSelected: boolean
): L.DivIcon {
  const palette = getHazardPalette(volcano.alertLevel);
  const elevated = volcano.statusLevel >= 3 || isSelected;
  const diameter = elevated ? 30 : 22;
  const svgSize = elevated ? 16 : 12;

  const root = makeEl("div", {
    display: "inline-flex",
    flexDirection: "column",
    alignItems: "center",
    gap: "2px",
    transform: `translate(-50%, -${Math.round(diameter / 2)}px)`,
    pointerEvents: "auto",
  });

  const pin = makeEl("div", {
    width: `${diameter}px`,
    height: `${diameter}px`,
    borderRadius: "9999px",
    backgroundColor: "#ffffff",
    border: `${isSelected ? 3 : 2}px solid ${palette.fg}`,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    boxShadow: isSelected
      ? "0 0 0 3px #111a4a, 0 3px 8px rgba(17, 26, 74, 0.28)"
      : "0 1px 4px rgba(17, 26, 74, 0.2)",
  });
  pin.appendChild(createVolcanoSvg(palette.fg, svgSize));
  root.appendChild(pin);

  if (elevated) {
    const label = makeEl("div", {
      display: "inline-flex",
      alignItems: "center",
      gap: "3px",
      padding: "1px 5px",
      borderRadius: "5px",
      backgroundColor: "rgba(255, 255, 255, 0.96)",
      border: `1px solid ${isSelected ? "#111a4a" : "#e3e4e8"}`,
      boxShadow: "0 1px 3px rgba(17, 26, 74, 0.14)",
      whiteSpace: "nowrap",
    });
    label.appendChild(
      makeEl(
        "span",
        {
          fontSize: "9px",
          fontWeight: "700",
          color: palette.fg,
          backgroundColor: palette.soft,
          padding: "0 3px",
          borderRadius: "3px",
        },
        palette.badgeLabel
      )
    );
    label.appendChild(makeEl("span", { fontSize: "10px", fontWeight: "700", color: "#111a4a" }, volcano.name));
    root.appendChild(label);
  }

  return L.divIcon({
    html: root,
    className: "cuak-div-icon",
    iconSize: [0, 0],
    iconAnchor: [0, 0],
    popupAnchor: [0, -16],
  });
}

export function buildRealVolcanoPopup(volcano: MagmaVolcanoItem): HTMLElement {
  const palette = getHazardPalette(volcano.alertLevel);
  const box = makeEl("div", { minWidth: "200px", maxWidth: "260px" });
  const badges = makeEl("div", { display: "flex", flexWrap: "wrap", gap: "4px", marginBottom: "6px" });
  badges.appendChild(createPill(getVolcanoStatusTitle(volcano.statusLevel), palette.fg, palette.soft));
  if (volcano.hasVona) {
    badges.appendChild(createPill("VONA Aktif", "#111a4a", "#f1f5f9"));
  }
  box.appendChild(badges);
  box.appendChild(makeEl("p", { margin: "0", fontSize: "13px", fontWeight: "700", color: "#111a4a" }, `G. ${volcano.name} (${volcano.code})`));
  box.appendChild(makeEl("p", { margin: "4px 0 0 0", fontSize: "12px", color: "#3b3e47" }, `${volcano.regency}, ${volcano.province} (${volcano.elevationMasl} mdpl)`));
  if (volcano.sinceDate) {
    box.appendChild(makeEl("p", { margin: "4px 0 0 0", fontSize: "11px", color: "#5b5f6a" }, `Status sejak ${volcano.sinceDate}${volcano.sinceTimezone ? ` (${volcano.sinceTimezone})` : ""}`));
  }
  box.appendChild(makeEl("p", { margin: "6px 0 0 0", fontSize: "11px", fontWeight: "600", color: "#b83d0a" }, "Lihat panel detail untuk laporan VAR/VEN terbaru."));
  return box;
}

export function syncRealVolcanoGroup(
  group: L.LayerGroup,
  volcanoes: readonly MagmaVolcanoItem[],
  selectedVolcanoCode: string | null,
  visible: boolean,
  onSelect: (code: string) => void
): void {
  group.clearLayers();
  if (!visible) return;
  for (const volcano of volcanoes) {
    if (!isValidCoordinatePair(volcano.latitude, volcano.longitude)) continue;
    const isSelected = volcano.code === selectedVolcanoCode;
    const tooltipEl = makeEl("span", {}, `G. ${volcano.name} (${getVolcanoStatusTitle(volcano.statusLevel)})`);
    L.marker([volcano.latitude, volcano.longitude], {
      icon: createRealVolcanoIcon(volcano, isSelected),
      zIndexOffset: isSelected ? 550 : volcano.statusLevel * 60,
    })
      .bindTooltip(tooltipEl)
      .bindPopup(buildRealVolcanoPopup(volcano))
      .on("click", (event) => {
        L.DomEvent.stopPropagation(event);
        onSelect(volcano.code);
      })
      .addTo(group);
  }
}
