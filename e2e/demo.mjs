// Sobe o build em um servidor local e percorre as telas no Chromium do sistema.
import { preview } from 'vite';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';

const externo = process.argv[2];
const servidor = externo ? null : await preview({ preview: { port: 4317, strictPort: true, host: '127.0.0.1' }, logLevel: 'silent' });
const url = externo ?? 'http://127.0.0.1:4317/';
const capturas = process.env.CAPTURAS;
const nav = await chromium.launch({ executablePath: process.env.CHROMIUM ?? '/usr/bin/chromium' });
let ok = 0;
const erros = [];
const passo = async (nome, f) => { await f(); ok++; console.log('ok', nome); };
try {
  const ctx = await nav.newContext({ viewport: { width: 1360, height: 900 }, permissions: ['clipboard-read', 'clipboard-write'] });
  const p = await ctx.newPage();
  p.on('pageerror', (e) => erros.push(e.message));
  p.on('console', (m) => m.type() === 'error' && erros.push(m.text()));
  const foto = async (nome, pg = p) => capturas && pg.screenshot({ path: `${capturas}/rpgpedia-${nome}.png` });

  await passo('capa com mapa jogável e dado', async () => {
    await p.goto(url);
    await p.getByRole('heading', { name: /porta está fechada/ }).waitFor();
    await p.locator('canvas').waitFor();
    await p.waitForTimeout(500);
    await foto('depois');
    await p.getByRole('button', { name: 'Rolar um d20' }).click();
    const total = Number(await p.locator('.estouro strong').textContent());
    assert.ok(total >= 1 && total <= 20);
    await p.locator('.estouro').click();
  });

  await passo('ficha calcula e rola', async () => {
    await p.goto(url + '#/fichas');
    await p.getByRole('heading', { name: 'Fichas' }).waitFor();
    const vida = p.getByRole('meter', { name: 'Vida' });
    const antes = Number(await vida.getAttribute('aria-valuemax'));
    await p.getByRole('spinbutton', { name: 'Nível', exact: true }).fill('5');
    assert.ok(Number(await vida.getAttribute('aria-valuemax')) > antes);
    await p.getByRole('button', { name: 'Testar Força' }).click();
    await p.locator('.estouro').click();
    await p.getByRole('button', { name: 'Novo feitiço' }).click();
    await p.getByRole('textbox', { name: 'Nome do feitiço' }).fill('Teste');
    await p.getByRole('spinbutton', { name: 'Custo do feitiço' }).fill('3');
    const energia = p.getByRole('meter', { name: 'Energia' });
    const max = Number(await energia.getAttribute('aria-valuemax'));
    await p.getByRole('button', { name: 'Usar', exact: true }).click();
    assert.equal(Number(await energia.getAttribute('aria-valuenow')), max - 3);
    await foto('ficha');
  });

  await passo('link de leitura abre a ficha', async () => {
    await p.getByRole('button', { name: 'Link de leitura' }).click();
    const link = await p.locator('input[readonly]').inputValue();
    const outro = await (await nav.newContext()).newPage();
    await outro.goto(link);
    await outro.getByRole('heading', { name: 'Feiticeira de exemplo' }).waitFor();
    await outro.getByText('Somente leitura').waitFor();
  });

  await passo('guardar no acervo e copiar de volta', async () => {
    p.once('dialog', (d) => d.accept());
    await p.getByRole('button', { name: 'Guardar no acervo' }).click();
    await p.goto(url + '#/acervo');
    await p.getByRole('heading', { name: 'Feiticeira de exemplo' }).waitFor();
    await p.getByRole('button', { name: 'Criar cópia para mim' }).click();
    await p.getByRole('heading', { name: 'Fichas' }).waitFor();
    assert.equal(await p.locator('.abas a').count(), 2);
  });

  await passo('técnica vai ao acervo e volta para a ficha', async () => {
    await p.goto(url + '#/fichas');
    await p.getByRole('textbox', { name: 'Nome da técnica' }).fill('Técnica de teste');
    p.once('dialog', (d) => d.accept());
    await p.getByRole('button', { name: 'Guardar técnica' }).click();
    await p.goto(url + '#/acervo');
    p.once('dialog', (d) => d.accept());
    await p.getByRole('button', { name: 'Usar na ficha' }).click();
    assert.equal(await p.getByRole('textbox', { name: 'Nome da técnica' }).inputValue(), 'Técnica de teste');
  });

  await passo('mapa exportado volta pelo importador', async () => {
    await p.goto(url + '#/mesa');
    const [arq] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Exportar JSON' }).click()]);
    await p.locator('label:has-text("Importar JSON") input').setInputFiles(await arq.path());
    await p.getByRole('status').filter({ hasText: 'Mapa importado.' }).waitFor();
  });

  await passo('convite leva a campanha sem o que é privado', async () => {
    await p.goto(url + '#/campanhas');
    await p.getByRole('button', { name: 'Nova campanha' }).click();
    await p.getByRole('textbox', { name: 'Anotação' }).fill('segredo do mestre');
    await p.getByRole('checkbox', { name: 'só o mestre' }).check();
    await p.getByRole('button', { name: 'Anotar' }).click();
    await p.getByRole('button', { name: 'Link de convite' }).click();
    const link = await p.locator('input[readonly]').inputValue();
    const outro = await (await nav.newContext()).newPage();
    await outro.goto(link);
    await outro.getByRole('button', { name: 'Entrar na campanha' }).click();
    await outro.getByRole('heading', { name: 'Diário' }).waitFor();
    assert.equal(await outro.getByText('segredo do mestre').count(), 0);
  });

  await passo('mesa lado a lado, parede, desfazer e sincronia com a tela do jogador', async () => {
    await p.goto(url + '#/mesa');
    await p.locator('canvas[data-papel="mestre"]').waitFor();
    assert.equal(await p.locator('canvas').count(), 2);
    await p.waitForTimeout(500);
    await foto('mesa');
    const cenas = () => p.evaluate(() => JSON.parse(localStorage.getItem('rpgpedia:cenas')));
    const paredes = (await cenas())[0].andares[0].paredes.length;
    await p.getByRole('button', { name: 'Parede', exact: true }).click();
    const caixa = await p.locator('canvas[data-papel="mestre"]').boundingBox();
    const meio = { x: caixa.x + caixa.width / 2, y: caixa.y + caixa.height / 2 };
    await p.mouse.move(meio.x - 60, meio.y); await p.mouse.down(); await p.mouse.move(meio.x + 60, meio.y, { steps: 5 }); await p.mouse.up();
    assert.equal((await cenas())[0].andares[0].paredes.length, paredes + 1);
    await p.getByRole('button', { name: 'Desfazer' }).click();
    assert.equal((await cenas())[0].andares[0].paredes.length, paredes);

    const jogador = await ctx.newPage();
    await jogador.goto(`${url}#/mesa/${(await cenas())[0].id}/jogador`);
    await jogador.locator('canvas').waitFor();
    await jogador.waitForTimeout(300);
    const antes = await jogador.locator('canvas').screenshot();
    await p.getByRole('textbox', { name: 'Nome do mapa' }).fill('Mapa renomeado');
    await p.getByRole('checkbox', { name: /escuridão/ }).uncheck();
    await jogador.waitForTimeout(400);
    assert.ok(!antes.equals(await jogador.locator('canvas').screenshot()), 'a tela do jogador não mudou');
    await jogador.close();
  });

  await passo('jogador move a ficha com o mouse', async () => {
    await p.goto(url + '#/mesa');
    await p.evaluate(() => localStorage.removeItem('rpgpedia:cenas'));
    await p.reload();
    await p.getByRole('button', { name: 'Jogador', exact: true }).first().click();
    const tela = p.locator('canvas[data-papel="jogador"]');
    await tela.waitFor();
    await p.waitForTimeout(300);
    const c = await tela.boundingBox();
    const z = Math.min(c.width / 25, c.height / 17);
    const px = (x, y) => [c.x + (c.width - 24 * z) / 2 + x * z, c.y + (c.height - 16 * z) / 2 + y * z];
    const ficha = () => p.evaluate(() => JSON.parse(localStorage.getItem('rpgpedia:cenas'))[0].fichas[0]);
    const arrasta = async (de, para) => { await p.mouse.move(...px(...de)); await p.mouse.down(); await p.mouse.move(...px(...para), { steps: 8 }); await p.mouse.up(); };
    await arrasta([4.5, 9.5], [6.5, 9.5]);
    assert.equal((await ficha()).x, 6.5);
    await arrasta([6.5, 9.5], [8.5, 5.5]);
    assert.ok((await ficha()).y > 8, 'atravessou a parede');
    const porta = () => p.evaluate(() => JSON.parse(localStorage.getItem('rpgpedia:cenas'))[0].andares[0].portas[0].aberta);
    await p.mouse.click(...px(5.5, 8));
    assert.equal(await porta(), false, 'não fechou a porta');
    await p.mouse.click(...px(5.5, 8));
    assert.equal(await porta(), true, 'não abriu a porta');
    await foto('jogador');
  });

  await passo('campanha com iniciativa', async () => {
    await p.goto(url + '#/campanhas');
    await p.getByRole('button', { name: 'Nova campanha' }).click();
    await p.getByRole('combobox', { name: 'Adicionar ficha' }).selectOption({ index: 1 });
    await p.getByRole('button', { name: 'Iniciativa', exact: true }).click();
    await p.locator('.estouro').click();
    await p.getByRole('button', { name: 'Novo verbete' }).click();
    await p.getByRole('textbox', { name: 'Nome do verbete' }).fill('Maldição menor');
    await p.getByRole('button', { name: 'Pôr em combate' }).click();
    await p.locator('.estouro').click();
    assert.equal(await p.locator('.iniciativa li').count(), 2);
    await p.getByRole('button', { name: 'Próximo turno' }).click();
    await p.getByRole('button', { name: 'Próximo turno' }).click();
    await p.getByRole('heading', { name: 'Iniciativa, rodada 2' }).waitFor();
    await foto('campanha');
  });

  await passo('celular sem rolagem lateral', async () => {
    const m = await (await nav.newContext({ viewport: { width: 360, height: 740 }, isMobile: true, hasTouch: true })).newPage();
    m.on('pageerror', (e) => erros.push(e.message));
    for (const rota of ['', '#/fichas', '#/mesa', '#/campanhas', '#/acervo']) {
      await m.goto(url + rota);
      await m.waitForTimeout(400);
      const sobra = await m.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      assert.ok(sobra <= 0, `${rota || 'capa'} sobra ${sobra}px`);
      await foto('celular-' + (rota.slice(2) || 'capa'), m);
    }
  });

  assert.deepEqual(erros, []);
  console.log(`${ok} passos, 0 erros no console`);
} finally {
  await nav.close();
  await servidor?.close();
}
