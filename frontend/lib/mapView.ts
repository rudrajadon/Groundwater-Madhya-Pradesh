import L from "leaflet";

// Bounding box of Madhya Pradesh (from the district boundaries GeoJSON).
export const MP_BOUNDS: L.LatLngBoundsExpression = [
  [21.07, 74.03],
  [26.87, 82.81],
];

export const isPhone = () => typeof window !== "undefined" && window.innerWidth <= 768;

// On phones a fixed zoom of 7 crops the state on both sides, so fit the
// whole state to the screen instead, kept above the legend card in the
// bottom-right corner. Desktop keeps the original view.
export function fitStateOnPhone(map: L.Map): boolean {
  if (!isPhone()) return false;
  map.fitBounds(MP_BOUNDS, {
    paddingTopLeft: [12, 12],
    paddingBottomRight: [12, 220],
    animate: false,
  });
  return true;
}
