/** Picture quality, best first; past the last step the flat office takes over. */
export const QUALITY = [
  { pixelRatio: 2, shadows: true },
  { pixelRatio: 1.5, shadows: false },
  { pixelRatio: 1, shadows: false },
] as const;

const WINDOW_S = 2.5;
/** Below this the picture steps down. The idle cap is 30 fps, so a healthy phone never gets near it. */
export const LOW_FPS = 22;

/** Counts drawn frames and says when to step the quality down. */
export class FpsGuard {
  step = 0;
  /** Frame rate over the last full window. */
  fps = 0;
  private n = 0;
  private t = 0;
  // The first frames compile shaders and upload the art; they say nothing about the phone.
  private skip = 1.5;

  /** One drawn frame, `dt` seconds after the previous one. */
  frame(dt: number): 'ok' | 'down' | 'off' {
    if (dt > 0.6) return 'ok'; // a pause, an ad or another app, not a slow frame
    if (this.skip > 0) { this.skip -= dt; return 'ok'; }
    this.n++;
    this.t += dt;
    if (this.t < WINDOW_S) return 'ok';
    this.fps = this.n / this.t;
    this.n = this.t = 0;
    if (this.fps >= LOW_FPS) return 'ok';
    if (this.step >= QUALITY.length - 1) return 'off';
    this.step++;
    this.skip = 0.5;
    return 'down';
  }
}
