import L from "leaflet";

// Bounding box of Madhya Pradesh (from the district boundaries GeoJSON).
export const MP_BOUNDS: L.LatLngBoundsExpression = [
  [21.07, 74.03],
  [26.87, 82.81],
];

// How much closer than "whole state fits" the map opens on phones.
const START_ZOOM_BOOST = 0.4;

export const isPhone = () => typeof window !== "undefined" && window.innerWidth <= 768;

// On phones a fixed zoom of 7 crops the state on both sides, so fit the
// whole state to the screen instead, kept above the legend card in the
// bottom-right corner. Desktop keeps the original view.
export function fitStateOnPhone(map: L.Map, bottomPad = 220): boolean {
  if (!isPhone()) return false;
  map.fitBounds(MP_BOUNDS, {
    paddingTopLeft: [12, 12],
    paddingBottomRight: [12, bottomPad],
    animate: false,
  });
  // Then step in a little so the districts are easier to read; the
  // state's far edges sit just off screen.
  map.setZoom(map.getZoom() + START_ZOOM_BOOST, { animate: false });
  return true;
}

// Zoom to a district on a phone, leaving room at the bottom for the
// district card so the district itself stays visible.
export function fitDistrictOnPhone(map: L.Map, bounds: L.LatLngBounds): boolean {
  if (!isPhone()) return false;
  map.fitBounds(bounds, { paddingTopLeft: [16, 16], paddingBottomRight: [16, 190], maxZoom: 11 });
  return true;
}
