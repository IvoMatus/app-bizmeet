// Check de post-likes: `node scripts/check-post-likes.mjs` (Node ≥ 23.6 importa .ts sin flags).
import assert from 'node:assert/strict';

import { getLike, likesClock, saveLikes, toggleLike } from '../src/utils/post-likes.ts';

const on = (likesCount) => ({ likesCount, likedByMe: true });
const off = (likesCount) => ({ likesCount, likedByMe: false });

/** API falsa: cada pedido queda en espera hasta que el check lo responde. */
function fakeApi() {
  const calls = [];
  const send = (liked) => new Promise((resolve, reject) => calls.push({ liked, resolve, reject }));
  return { calls, send };
}
const tick = () => new Promise((resolve) => setTimeout(resolve));

// Una API sin los campos: 0 y sin like.
saveLikes([{ id: 'vieja' }], likesClock());
assert.deepEqual(getLike('vieja'), off(0));

// Se ve al instante y queda el número de la API (otra persona también dio like).
{
  const { calls, send } = fakeApi();
  saveLikes([{ id: 'a', ...off(2) }], likesClock());
  const done = toggleLike('a', send);
  assert.deepEqual(getLike('a'), on(3));
  calls[0].resolve(on(5));
  await done;
  assert.deepEqual(getLike('a'), on(5));
}

// Si falla, vuelve a lo anterior y tira el error.
{
  const { calls, send } = fakeApi();
  const done = toggleLike('a', send);
  assert.deepEqual(getLike('a'), off(4));
  calls[0].reject(new Error('sin red'));
  await assert.rejects(done, /sin red/);
  assert.deepEqual(getLike('a'), on(5));
}

// Tres toques seguidos: un solo pedido, porque lo último es igual a lo enviado.
{
  const { calls, send } = fakeApi();
  saveLikes([{ id: 'b', ...off(0) }], likesClock());
  const done = toggleLike('b', send);
  toggleLike('b', send);
  toggleLike('b', send);
  assert.deepEqual(getLike('b'), on(1));
  calls[0].resolve(on(1));
  await done;
  assert.equal(calls.length, 1);
  assert.deepEqual(getLike('b'), on(1));
}

// Dos toques: el segundo pedido sale recién con la respuesta del primero, y sin parpadeo.
{
  const { calls, send } = fakeApi();
  saveLikes([{ id: 'c', ...off(0) }], likesClock());
  const done = toggleLike('c', send);
  toggleLike('c', send);
  assert.equal(calls.length, 1);
  calls[0].resolve(on(1));
  await tick();
  assert.deepEqual(getLike('c'), off(0));
  assert.deepEqual(calls.map((c) => c.liked), [true, false]);
  calls[1].resolve(off(0));
  await done;
  assert.deepEqual(getLike('c'), off(0));
}

// Falla el primero pero ya había cambiado de idea: manda lo último, sin error.
{
  const { calls, send } = fakeApi();
  saveLikes([{ id: 'd', ...off(0) }], likesClock());
  const done = toggleLike('d', send);
  toggleLike('d', send);
  calls[0].reject(new Error('sin red'));
  await tick();
  assert.deepEqual(calls.map((c) => c.liked), [true, false]);
  calls[1].resolve(off(0));
  await done;
  assert.deepEqual(getLike('d'), off(0));
}

// Una lectura pedida antes del like no lo pisa, llegue durante o después; una posterior sí actualiza.
{
  const { calls, send } = fakeApi();
  saveLikes([{ id: 'e', ...off(0) }], likesClock());
  const since = likesClock();
  const done = toggleLike('e', send);
  saveLikes([{ id: 'e', ...off(0) }], since);
  assert.deepEqual(getLike('e'), on(1));
  calls[0].resolve(on(1));
  await done;
  saveLikes([{ id: 'e', ...off(0) }], since);
  assert.deepEqual(getLike('e'), on(1));
  saveLikes([{ id: 'e', ...on(9) }], likesClock());
  assert.deepEqual(getLike('e'), on(9));
}

console.log('post-likes OK');
