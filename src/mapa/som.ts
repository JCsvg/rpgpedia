import type { Som } from './modelo';
// Sons sintetizados na hora (nenhum arquivo de audio). Volume cai com a distancia ate a fonte.
export function criarAmbiente() {
  const ac = new AudioContext();
  const ruido = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
  const d = ruido.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const vozes = new Map<string, GainNode>();
  const nos: AudioScheduledSourceNode[] = [];
  function voz(som: Som) {
    const g = ac.createGain();
    g.gain.value = 0;
    g.connect(ac.destination);
    if (som === 'chuva' || som === 'vento') {
      const src = ac.createBufferSource(), f = ac.createBiquadFilter();
      src.buffer = ruido; src.loop = true;
      f.type = som === 'chuva' ? 'highpass' : 'lowpass'; f.frequency.value = som === 'chuva' ? 1800 : 380;
      src.connect(f).connect(g); src.start(); nos.push(src);
    } else {
      const osc = ac.createOscillator();
      osc.type = som === 'zumbido' ? 'sawtooth' : 'sine'; osc.frequency.value = som === 'zumbido' ? 100 : 48;
      const f = ac.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
      osc.connect(f).connect(g); osc.start(); nos.push(osc);
    }
    return g;
  }
  return {
    ajustar(volumes: Map<string, { som: Som; volume: number }>) {
      for (const [id, g] of vozes) if (!volumes.has(id)) g.gain.setTargetAtTime(0, ac.currentTime, 0.1);
      for (const [id, { som, volume }] of volumes) {
        let g = vozes.get(id);
        if (!g) vozes.set(id, (g = voz(som)));
        g.gain.setTargetAtTime(volume * (som === 'zumbido' ? 0.08 : 0.2), ac.currentTime, 0.15);
      }
    },
    fechar() { nos.forEach((n) => n.stop()); ac.close(); },
  };
}
