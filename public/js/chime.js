// Two soft notes. A browser allows sound only after somebody has pressed something on the page.
let audio = null;
export function allowSound() {
  audio ??= new (window.AudioContext ?? window.webkitAudioContext)();
  return audio.resume();
}
export const soundAllowed = () => audio?.state === 'running';
export function chime() {
  if (!soundAllowed()) return;
  [[660, 0], [880, 0.24], [660, 0.9], [880, 1.14]].forEach(([pitch, after]) => {
    const start = audio.currentTime + after;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.frequency.value = pitch;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.5, start + 0.03);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.6);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.65);
  });
}
