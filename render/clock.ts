export interface ClockSample {
  readonly seconds: number;
  readonly deltaSeconds: number;
  readonly averageFrameMs: number;
  readonly paused: boolean;
}

type ClockListener = (sample: ClockSample) => void;

export class SceneClock {
  private readonly listeners = new Set<ClockListener>();
  private readonly frameDurations: number[] = [];
  private originMs = performance.now();
  private previousFrameMs = this.originMs;
  private currentSeconds = 0;
  private pausedSeconds = 0;
  private paused = false;
  private running = false;
  private frameRequest = 0;

  subscribe(listener: ClockListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.frameRequest = requestAnimationFrame(this.frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.frameRequest);
  }

  seek(seconds: number): void {
    this.paused = true;
    this.pausedSeconds = seconds;
    this.currentSeconds = seconds;
    this.publish(0);
  }

  play(): void {
    if (!this.paused) return;
    this.originMs = performance.now() - this.pausedSeconds * 1000;
    this.previousFrameMs = performance.now();
    this.paused = false;
  }

  sample(): ClockSample {
    return {
      seconds: this.currentSeconds,
      deltaSeconds: 0,
      averageFrameMs: this.averageFrameMs(),
      paused: this.paused,
    };
  }

  private readonly frame = (frameMs: number): void => {
    if (!this.running) return;

    const elapsedMs = frameMs - this.previousFrameMs;
    this.previousFrameMs = frameMs;
    if (!this.paused && elapsedMs > 0 && elapsedMs < 5000) {
      this.frameDurations.push(elapsedMs);
      if (this.frameDurations.length > 120) this.frameDurations.shift();
    }

    if (!this.paused) this.currentSeconds = (frameMs - this.originMs) / 1000;
    this.publish(this.paused ? 0 : elapsedMs / 1000);
    this.frameRequest = requestAnimationFrame(this.frame);
  };

  private publish(deltaSeconds: number): void {
    const sample: ClockSample = {
      seconds: this.currentSeconds,
      deltaSeconds,
      averageFrameMs: this.averageFrameMs(),
      paused: this.paused,
    };
    for (const listener of this.listeners) listener(sample);
  }

  private averageFrameMs(): number {
    if (this.frameDurations.length === 0) return 0;
    return (
      this.frameDurations.reduce((total, duration) => total + duration, 0) /
      this.frameDurations.length
    );
  }
}
