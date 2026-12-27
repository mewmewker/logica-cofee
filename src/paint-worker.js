import { paint } from './surface.js';
self.onmessage = ({ data: { look, mask } }) => {
  const pixels = paint(look, mask);
  self.postMessage(pixels, [pixels.buffer]);
};
