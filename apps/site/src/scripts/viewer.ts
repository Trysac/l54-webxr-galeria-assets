/** Registers <xr-asset-viewer> and <xr-showroom> on pages that use them (three.js stays lazy). */
import '../../../../packages/xr-asset-viewer/src/index.ts';

// The component hands the AR photo to the page; the gallery saves it on the device, nowhere else.
document.addEventListener('xr-photo', (ev) => {
  const blob = (ev as CustomEvent<{ blob?: Blob }>).detail.blob;
  if (!blob) return;
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'xr-showroom-photo.png';
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
});
