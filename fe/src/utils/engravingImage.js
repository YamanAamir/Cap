// The visor engraving is sent to the 3D cap as a mirrored picture of the text.
export function engravingImage(text) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!text || text.trim() === '') {
    canvas.width = 1;
    canvas.height = 1;
    return canvas.toDataURL('image/png');
  }

  const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || window.innerWidth < 768;
  canvas.width = isMobile ? 1400 : 2800;
  canvas.height = isMobile ? 256 : 512;
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.scale(-1, 1);
  ctx.font = `${isMobile ? 60 : 120}px Arial`;
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.fillText(text, 0, 0);

  const image = canvas.toDataURL('image/png');
  // Frees the large canvas buffer at once.
  canvas.width = 1;
  canvas.height = 1;
  return image;
}
