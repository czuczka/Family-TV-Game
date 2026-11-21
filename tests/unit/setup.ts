import '@testing-library/jest-dom/vitest';

const canvasContext = {
  clearRect: vi.fn(),
  drawImage: vi.fn(),
  imageSmoothingEnabled: true,
};

Object.defineProperty(HTMLCanvasElement.prototype, 'getContext', {
  configurable: true,
  value: vi.fn(() => canvasContext),
});
