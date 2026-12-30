import { foldText, type Specialty } from '@onyx/core';

/** Words people type for a repair, matched to the trade that does it. French and English. */
const KEYWORDS: Record<Specialty, string> = {
  mechanic: 'mecanique mecanicien moteur vidange huile frein freins plaquette embrayage courroie suspension mechanic engine oil change brake brakes clutch belt',
  electrical: 'electricite electricien alternateur demarreur phare cablage electrical electrician alternator starter wiring light',
  tires: 'pneu pneus crevaison creve jante equilibrage vulcanisateur tire tires tyre tyres flat puncture wheel',
  towing: 'remorquage remorqueuse depanneuse plateau towing tow truck',
  battery: 'batterie batteries boost cables battery batteries jump start',
  diagnostics: 'diagnostic diagnostics scanner valise voyant code warning light scan',
  ac: 'climatisation clim froid gaz climatiseur air con conditioning ac cooling',
  bodywork: 'carrosserie carrossier tolerie peinture pare-chocs bosse bodywork body paint dent bumper',
};

export function specialtiesFor(text: string): Specialty[] {
  const words = foldText(text).split(/\s+/).filter((w) => w.length > 1);
  if (!words.length) return [];
  return (Object.keys(KEYWORDS) as Specialty[]).filter((s) => {
    const known = KEYWORDS[s].split(' ');
    return words.some((w) => known.some((k) => k === w || (w.length > 3 && k.startsWith(w))));
  });
}
