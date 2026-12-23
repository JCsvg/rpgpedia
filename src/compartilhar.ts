// O conteudo vai inteiro no endereco, comprimido. Nada passa por servidor.
const b64 = (b: Uint8Array) => btoa(Array.from(b, (c) => String.fromCharCode(c)).join('')).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '');
const deB64 = (s: string) => Uint8Array.from(atob(s.replaceAll('-', '+').replaceAll('_', '/')), (c) => c.charCodeAt(0));

export async function empacotar(dado: unknown): Promise<string> {
  const fluxo = new Blob([JSON.stringify(dado)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  return b64(new Uint8Array(await new Response(fluxo).arrayBuffer()));
}
export async function desempacotar<T>(texto: string): Promise<T> {
  if (texto.length > 200_000) throw new Error('Link grande demais.');
  const leitor = new Blob([deB64(texto)]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
  const partes: Uint8Array<ArrayBuffer>[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.length;
    if (total > 2_000_000) { await leitor.cancel(); throw new Error('Conteúdo grande demais.'); }
    partes.push(value as Uint8Array<ArrayBuffer>);
  }
  return JSON.parse(await new Blob(partes).text());
}
