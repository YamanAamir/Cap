import { updateEmbroidery } from './embroideryBridge';
import { engravingImage } from './engravingImage';

const isPhoto = value => typeof value === 'string' && value.startsWith('data:image');

// The message for the chosen band: its own colour, or black ("Sort"), in the chosen material.
export function bandMaterialMessage(band, program) {
  const key = String(program || '').toLowerCase();
  const color = String(band?.['Huebånd'] || key).toLowerCase();
  const material = String(band?.Materiale || 'bomuld').toLowerCase();
  const isOwnColor = color === key || (key === 'landmand' && color === 'grøn');
  return `UDDANNELSESBÅNDMateriale:${isOwnColor ? key : 'black'}:${material}`;
}

// The mobile 3D cap only knows these exact words, not "Guld" or "Sølv".
export function topEdgeMessage(topkant) {
  return `Topkant:${{ guld: 'Hvid guld', sølv: 'sølv' }[String(topkant || '').toLowerCase()] || 'none'}`;
}

// The parts of the design that only their own step sends to the 3D cap. Without this, a refresh or
// coming back from the payment page shows the cap without them until the customer opens each step.
export function sendSavedDesign(options, send) {
  const { BRODERI = {}, SKYGGE = {}, FOER = {} } = options;
  const band = options['UDDANNELSESBÅND'] || {};

  const force = { force: true };
  updateEmbroidery('front', { name: band['Broderi foran'], colorName: band['Broderi farve'] || 'Guld' }, force);
  updateEmbroidery('back', { name: BRODERI['Navne broderi'], colorName: BRODERI.Broderifarve || 'Guld' }, force);
  updateEmbroidery('bottom', { name: BRODERI.Skolebroderi, colorName: BRODERI['Skolebroderi farve'] || 'Guld' }, force);

  if (band['år']) send(`Year:${band['år']}`);

  const hasNoEdge = ['Glimmer', 'Shimmer'].includes(SKYGGE.Type);
  if (SKYGGE.Materiale === 'Med kant' && !hasNoEdge) send('SkyggeMateriale:Med kant');
  const shadowBand = { guld: 'skyggeband:guld', 'sølv': 'skyggeband:sølv' }[String(SKYGGE['Skyggebånd'] || '').toLowerCase()];
  if (shadowBand) send(shadowBand);
  for (const line of [1, 2, 3]) {
    const text = SKYGGE[`Skyggegravering Line ${line}`];
    if (typeof text !== 'string' || !text.trim()) continue;
    send(`EngravingLine${line}Image${engravingImage(text)}`);
    send(`engravingLine${line}:${text}`);
  }

  const photo = FOER['Indvendigt foer billede'];
  if (isPhoto(photo)) send(`Innerlining:${photo}`);
}
