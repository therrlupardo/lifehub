import { TestBed } from '@angular/core/testing';
import { AudioCueService } from './audio-cue.service';

/** Minimal fake standing in for the bits of `AudioContext` the service touches. */
class FakeOscillator {
  frequency = { value: 0 };
  type = 'sine';
  connect = vi.fn();
  start = vi.fn();
  stop = vi.fn();
}

class FakeGain {
  gain = { value: 0, setTargetAtTime: vi.fn() };
  connect = vi.fn();
}

class FakeAudioContext {
  state: 'running' | 'suspended' = 'running';
  currentTime = 0;
  destination = {};
  resume = vi.fn().mockResolvedValue(undefined);
  createOscillator = vi.fn(() => new FakeOscillator());
  createGain = vi.fn(() => new FakeGain());
}

describe('AudioCueService', () => {
  let service: AudioCueService;
  let originalAudioContext: typeof window.AudioContext;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(AudioCueService);
    originalAudioContext = window.AudioContext;
  });

  afterEach(() => {
    window.AudioContext = originalAudioContext;
    vi.restoreAllMocks();
  });

  it('creates an AudioContext on init (the priming user-gesture call)', () => {
    const ctorSpy = vi.fn(function () {
      return new FakeAudioContext();
    });
    window.AudioContext = ctorSpy as unknown as typeof window.AudioContext;

    service.init();

    expect(ctorSpy).toHaveBeenCalledTimes(1);
  });

  it('resumes an existing suspended context instead of creating a new one', () => {
    const fake = new FakeAudioContext();
    fake.state = 'suspended';
    const ctorSpy = vi.fn(function () {
      return fake;
    });
    window.AudioContext = ctorSpy as unknown as typeof window.AudioContext;

    service.init();
    service.init();

    expect(ctorSpy).toHaveBeenCalledTimes(1);
    expect(fake.resume).toHaveBeenCalled();
  });

  it('beep() triggers an oscillator tone once the context is primed', () => {
    const fake = new FakeAudioContext();
    window.AudioContext = vi.fn(function () {
      return fake;
    }) as unknown as typeof window.AudioContext;
    service.init();

    service.beep(880, 0.1, 0.2);

    expect(fake.createOscillator).toHaveBeenCalledTimes(1);
    expect(fake.createGain).toHaveBeenCalledTimes(1);
  });

  it('degrades gracefully (with a debug log) when WebAudio is unavailable', () => {
    window.AudioContext = undefined as unknown as typeof window.AudioContext;
    (window as unknown as { webkitAudioContext?: unknown }).webkitAudioContext =
      undefined;
    const debugSpy = vi
      .spyOn(console, 'debug')
      .mockImplementation(() => undefined);

    service.init();
    service.beep(880, 0.1); // no-op: never throws even though init() bailed out

    expect(debugSpy).toHaveBeenCalled();
  });

  it('beep() is a no-op (with a debug log) before init() has run', () => {
    const debugSpy = vi
      .spyOn(console, 'debug')
      .mockImplementation(() => undefined);

    service.beep(880, 0.1);

    expect(debugSpy).toHaveBeenCalled();
  });
});
