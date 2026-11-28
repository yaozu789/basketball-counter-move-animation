export interface ClockSample {
  readonly seconds: number;
  readonly deltaSeconds: number;
  readonly averageFrameMs: number;
  readonly p95FrameMs: number;
  readonly paused: boolean;
}

type ClockListener = (sample: ClockSample) => void;
export type PlaybackSpeed = 1 | 0.5 | 0.25;

export class SceneClock {
  private readonly listeners = new Set<ClockListener>();
  private readonly frameDurations: number[] = [];
  private previousFrameMs = performance.now();
  private currentSeconds = 0;
  private paused = false;
  private running = false;
  private frameRequest = 0;
  private speed: PlaybackSpeed = 1;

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
    this.currentSeconds = seconds;
    this.publish(0);
  }

  pause(): void {
    this.paused = true;
    this.publish(0);
  }

  play(): void {
    this.previousFrameMs = performance.now();
    this.paused = false;
  }

  setSpeed(speed: PlaybackSpeed): void {
    this.speed = speed;
  }

  sample(): ClockSample {
    return {
      seconds: this.currentSeconds,
      deltaSeconds: 0,
      averageFrameMs: this.averageFrameMs(),
      p95FrameMs: this.p95FrameMs(),
      paused: this.paused,
    };
  }

  private readonly frame = (frameMs: number): void => {
    if (!this.running) return;

    const elapsedMs = Math.max(0, frameMs - this.previousFrameMs);
    this.previousFrameMs = Math.max(this.previousFrameMs, frameMs);
    if (!this.paused && elapsedMs > 0 && elapsedMs < 5000) {
      this.frameDurations.push(elapsedMs);
      if (this.frameDurations.length > 600) this.frameDurations.shift();
    }

    const deltaSeconds = this.paused ? 0 : (elapsedMs / 1000) * this.speed;
    if (!this.paused) {
      this.currentSeconds += deltaSeconds;
      this.publish(deltaSeconds);
    }
    this.frameRequest = requestAnimationFrame(this.frame);
  };

  private publish(deltaSeconds: number): void {
    const sample: ClockSample = {
      seconds: this.currentSeconds,
      deltaSeconds,
      averageFrameMs: this.averageFrameMs(),
      p95FrameMs: this.p95FrameMs(),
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

  private p95FrameMs(): number {
    if (this.frameDurations.length === 0) return 0;
    const sorted = [...this.frameDurations].sort((a, b) => a - b);
    return sorted[Math.min(sorted.length - 1, Math.ceil(sorted.length * 0.95) - 1)]!;
  }
}
