/** Position du plan dans le canevas : décalage en pixels écran et facteur de zoom. */
export interface Camera {
  x: number;
  y: number;
  zoom: number;
}

export interface Taille {
  largeur: number;
  hauteur: number;
}

export const ZOOM_MIN = 0.2;
export const ZOOM_MAX = 2.5;

/** Zoome en gardant fixe le point du plan situé sous (`x`, `y`). */
export function zoomerVers(camera: Camera, facteur: number, x: number, y: number): Camera {
  const zoom = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, camera.zoom * facteur));
  const ratio = zoom / camera.zoom;
  return { zoom, x: x - (x - camera.x) * ratio, y: y - (y - camera.y) * ratio };
}

/**
 * Montre tout le plan, centré. Avec `zoomMinimal`, le plan reste lisible quitte à dépasser : on
 * affiche alors son début (les racines, à gauche).
 */
export function cadrer(plan: Taille, vue: Taille, zoomMinimal = ZOOM_MIN): Camera {
  const ideal = Math.min(vue.largeur / plan.largeur, vue.hauteur / plan.hauteur, 1);
  const zoom = Math.max(ideal, zoomMinimal);
  return {
    zoom,
    x: Math.max(0, (vue.largeur - plan.largeur * zoom) / 2),
    y: Math.max(0, (vue.hauteur - plan.hauteur * zoom) / 2),
  };
}

/** Déplacement minimal qui amène un point du plan à `marge` pixels au moins des bords. */
export function reveler(
  camera: Camera,
  point: { x: number; y: number },
  vue: Taille,
  marge: number,
): Camera {
  const ecart = (position: number, longueur: number): number => {
    const bord = Math.min(marge, longueur / 2);
    return Math.min(Math.max(position, bord), longueur - bord) - position;
  };
  return {
    ...camera,
    x: camera.x + ecart(camera.x + point.x * camera.zoom, vue.largeur),
    y: camera.y + ecart(camera.y + point.y * camera.zoom, vue.hauteur),
  };
}

export function estVisible(camera: Camera, point: { x: number; y: number }, vue: Taille): boolean {
  const x = camera.x + point.x * camera.zoom;
  const y = camera.y + point.y * camera.zoom;
  return x >= 0 && x <= vue.largeur && y >= 0 && y <= vue.hauteur;
}
