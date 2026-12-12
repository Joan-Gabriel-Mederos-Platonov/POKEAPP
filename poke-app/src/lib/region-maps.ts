// Mapas oficiales de cada región (arte de los juegos, © Nintendo / Game Freak / The Pokémon Company).
// Se sirven desde WikiDex (images.wikidexcdn.net) a través del optimizador de imágenes de Next,
// así WikiDex solo recibe una petición por imagen y despliegue. No se guardan en el repositorio.
// Si una imagen deja de cargar, la página vuelve al esquema propio (RegionMap).

export type RegionMapImage = {
  label: string;   // versión del mapa (juego)
  file: string;    // nombre del archivo en WikiDex
  src: string;     // URL de la imagen (miniatura de 1600 px si el original es más grande)
  w: number; h: number;
  labelled?: boolean; // tiene los nombres de los lugares escritos
};

const CDN = "https://images.wikidexcdn.net/mwuploads/wikidex";
const m = (label: string, file: string, path: string, w: number, h: number, labelled = false): RegionMapImage =>
  ({ label, file, src: `${CDN}/${path}`, w, h, labelled });

export const REGION_MAPS: Record<string, RegionMapImage[]> = {
  kanto: [
    m("Rojo Fuego y Verde Hoja", "Mapa de Kanto señalizado RFVH.png", "7/7e/latest/20081229145445/Mapa_de_Kanto_se%C3%B1alizado_RFVH.png", 1027, 683, true),
    m("Let's Go, Pikachu! y Let's Go, Eevee!", "Mapa de Kanto LGPE.png", "thumb/5/5b/latest/20180712231931/Mapa_de_Kanto_LGPE.png/1600px-Mapa_de_Kanto_LGPE.png", 1600, 1131),
  ],
  johto: [
    m("HeartGold y SoulSilver", "Johto HGSS.png", "thumb/f/fe/latest/20260731235359/Johto_HGSS.png/1600px-Johto_HGSS.png", 1600, 1074),
  ],
  hoenn: [
    m("Rubí Omega y Zafiro Alfa", "Mapa de Hoenn ROZA señalizado.png", "thumb/7/73/latest/20141112124305/Mapa_de_Hoenn_ROZA_se%C3%B1alizado.png/1600px-Mapa_de_Hoenn_ROZA_se%C3%B1alizado.png", 1600, 1019, true),
    m("Rubí Omega y Zafiro Alfa (sin nombres)", "Mapa de Hoenn ROZA.png", "thumb/a/af/latest/20150228012617/Mapa_de_Hoenn_ROZA.png/1600px-Mapa_de_Hoenn_ROZA.png", 1600, 1131),
    m("Ilustración", "Hoenn.png", "c/c5/latest/20221229152009/Hoenn.png", 1080, 609),
  ],
  sinnoh: [
    m("Platino", "Sinnoh Pt.jpg", "thumb/4/44/latest/20230102025400/Sinnoh_Pt.jpg/1600px-Sinnoh_Pt.jpg", 1600, 1132),
    m("Diamante Brillante y Perla Reluciente", "Sinnoh DBPR.png", "thumb/d/d2/latest/20210825190744/Sinnoh_DBPR.png/1600px-Sinnoh_DBPR.png", 1600, 1131),
  ],
  teselia: [
    m("Negro 2 y Blanco 2", "Teselia N2B2.png", "2/29/latest/20160818015101/Teselia_N2B2.png", 1536, 1006),
    m("Negro y Blanco", "Teselia.png", "thumb/6/60/latest/20260731235921/Teselia.png/1600px-Teselia.png", 1600, 1009),
  ],
  kalos: [
    m("X e Y", "Mapa de Kalos XY señalizado.png", "thumb/7/7e/latest/20140917104423/Mapa_de_Kalos_XY_se%C3%B1alizado.png/1600px-Mapa_de_Kalos_XY_se%C3%B1alizado.png", 1600, 1048, true),
    m("X e Y (sin nombres)", "Mapa Kalos.png", "0/05/latest/20160917035956/Mapa_Kalos.png", 1032, 676),
  ],
  alola: [
    m("Sol y Luna", "Mapa Alola señalizado SL.png", "2/2d/latest/20180208020259/Mapa_Alola_se%C3%B1alizado_SL.png", 1200, 848, true),
    m("Sol y Luna (ilustración)", "Alola.png", "thumb/6/6c/latest/20160602144055/Alola.png/1600px-Alola.png", 1600, 1131),
    m("Ultrasol y Ultraluna", "Alola USUL.png", "thumb/e/e5/latest/20170819025541/Alola_USUL.png/1600px-Alola_USUL.png", 1600, 1131),
  ],
  galar: [
    m("Espada y Escudo", "Galar.png", "thumb/4/41/latest/20190227161647/Galar.png/1600px-Galar.png", 1600, 2263),
  ],
  hisui: [
    m("Leyendas Pokémon: Arceus", "Hisui.png", "thumb/5/5b/latest/20210819111244/Hisui.png/1600px-Hisui.png", 1600, 889),
  ],
  paldea: [
    m("Escarlata y Púrpura", "Mapa de Paldea con nombres.png", "9/96/latest/20230917213245/Mapa_de_Paldea_con_nombres.png", 1000, 1000, true),
    m("Escarlata y Púrpura (ilustración)", "Paldea.jpg", "thumb/a/a1/latest/20220803152242/Paldea.jpg/1600px-Paldea.jpg", 1600, 1131),
  ],
};

export const wikidexFilePage = (file: string) => `https://www.wikidex.net/wiki/Archivo:${encodeURIComponent(file.replace(/ /g, "_"))}`;
