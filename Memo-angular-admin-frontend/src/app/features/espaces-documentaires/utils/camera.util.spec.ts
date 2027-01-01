import { Camera, ZOOM_MAX, ZOOM_MIN, cadrer, estVisible, reveler, zoomerVers } from './camera.util';

const VUE = { largeur: 1000, hauteur: 600 };

describe('caméra du canevas', () => {
  it('garde le point sous le curseur en place pendant le zoom', () => {
    const avant: Camera = { x: 40, y: -20, zoom: 0.8 };
    const apres = zoomerVers(avant, 1.5, 300, 200);
    expect((300 - apres.x) / apres.zoom).toBeCloseTo((300 - avant.x) / avant.zoom);
    expect((200 - apres.y) / apres.zoom).toBeCloseTo((200 - avant.y) / avant.zoom);
  });

  it('borne le zoom sans dériver', () => {
    const limite = zoomerVers({ x: 10, y: 10, zoom: ZOOM_MAX }, 2, 300, 200);
    expect(limite).toEqual({ x: 10, y: 10, zoom: ZOOM_MAX });
    expect(zoomerVers(limite, 0.001, 0, 0).zoom).toBe(ZOOM_MIN);
  });

  it('cadre tout le plan, ou son début quand il serait illisible', () => {
    expect(cadrer({ largeur: 2000, hauteur: 600 }, VUE)).toEqual({ x: 0, y: 150, zoom: 0.5 });
    expect(cadrer({ largeur: 4000, hauteur: 300 }, VUE, 0.7)).toMatchObject({ x: 0, zoom: 0.7 });
  });

  it('révèle un nœud hors champ par le plus petit déplacement', () => {
    const camera: Camera = { x: 0, y: 0, zoom: 1 };
    expect(reveler(camera, { x: 500, y: 300 }, VUE, 80)).toEqual(camera);
    const revelee = reveler(camera, { x: 1500, y: 300 }, VUE, 80);
    expect(revelee.x).toBe(-580);
    expect(estVisible(camera, { x: 1500, y: 300 }, VUE)).toBe(false);
    expect(estVisible(revelee, { x: 1500, y: 300 }, VUE)).toBe(true);
  });
});
