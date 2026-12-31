const FORMAT_BYTES = 16;
const RIFF_BYTES = 36;
const PCM_MONO = 65_537;
const SAMPLE_RATE = 8000;
const ONE_BYTE_OF_EIGHT_BITS = 524_289;
const SECONDS = 2;
const PITCH = 440;
const MIDDLE = 128;
const LOUDNESS = 60;
const TURN = 2;

function numbers(...values: readonly number[]): Uint8Array {
  return new Uint8Array(Uint32Array.from(values).buffer);
}

function toneWav(): Uint8Array {
  const samples = Uint8Array.from({ length: SAMPLE_RATE * SECONDS }, (_unused, at) =>
    Math.round(MIDDLE + LOUDNESS * Math.sin((TURN * Math.PI * PITCH * at) / SAMPLE_RATE)),
  );
  const parts = [
    Buffer.from("RIFF"),
    numbers(RIFF_BYTES + samples.length),
    Buffer.from("WAVEfmt "),
    numbers(FORMAT_BYTES, PCM_MONO, SAMPLE_RATE, SAMPLE_RATE, ONE_BYTE_OF_EIGHT_BITS),
    Buffer.from("data"),
    numbers(samples.length),
    samples,
  ];
  return Uint8Array.from(Buffer.concat(parts));
}

export { toneWav };
