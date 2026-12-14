import { Vector2, type WebGLRenderer } from 'three';
import { flipRgbaRows } from './photo-export.ts';

// Isolate canvas readback from the frame loop. The game simulation is not touched.
export function capturePhoto(renderer: WebGLRenderer): Promise<Blob> {
  return new Promise((resolve, reject) => {
    let output: HTMLCanvasElement | undefined;
    const release = () => { if (output) { output.width = output.height = 0; output = undefined; } };
    try {
      const { x: width, y: height } = renderer.getDrawingBufferSize(new Vector2());
      if (width * height > 16_000_000) throw new RangeError('Screenshot too large');
      const pixels = new Uint8Array(width * height * 4);
      const gl = renderer.getContext();
      gl.readPixels(0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
      output = document.createElement('canvas');
      output.width = width;
      output.height = height;
      const context = output.getContext('2d');
      if (!context) throw new Error('Canvas 2D unavailable');
      context.putImageData(new ImageData(flipRgbaRows(pixels, width, height), width, height), 0, 0);
      output.toBlob(blob => {
        release();
        if (blob) resolve(blob); else reject(new Error('PNG export unavailable'));
      }, 'image/png');
    } catch (error) {
      release();
      reject(error);
    }
  });
}

/** Schedule readback only after the next complete frame has been rendered. */
export function createPhotoCaptureQueue(renderer: WebGLRenderer, readback = capturePhoto) {
  let request: { resolve: (blob: Blob) => void; reject: (error: unknown) => void } | undefined;
  return {
    capture(): Promise<Blob> {
      if (request) return Promise.reject(new Error('Photo capture already in progress'));
      return new Promise((resolve, reject) => { request = { resolve, reject }; });
    },
    flush(): void {
      if (!request) return;
      const current = request;
      request = undefined;
      void readback(renderer).then(current.resolve, current.reject);
    },
  };
}
