const assert = require('assert');
const http = require('http');
const { server } = require('./server');

function fetchUrl(port, path) {
  return new Promise((resolve, reject) => {
    http.get(`http://127.0.0.1:${port}${path}`, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => resolve({ statusCode: res.statusCode, headers: res.headers, body: data }));
    }).on('error', reject);
  });
}

server.listen(0, '127.0.0.1', async () => {
  const { port } = server.address();
  try {
    const indexRes = await fetchUrl(port, '/');
    assert.strictEqual(indexRes.statusCode, 200);
    assert.ok(indexRes.body.includes('Calligraphy Anemometer'), 'index.html should contain game title');

    const cssRes = await fetchUrl(port, '/style.css');
    assert.strictEqual(cssRes.statusCode, 200);

    const jsRes = await fetchUrl(port, '/game.js');
    assert.strictEqual(jsRes.statusCode, 200);
    assert.ok(jsRes.body.includes('drawBrassRotor'), 'game.js should include brass rotor rendering');
    assert.ok(jsRes.body.includes('drawCentralPressureGauge'), 'game.js should include central pressure gauge');
    assert.ok(jsRes.body.includes('drawInkSpills'), 'game.js should include ink spill obstacles');
    assert.ok(jsRes.body.includes('triggerRhythmBeat'), 'game.js should include rhythm beat controls');
    assert.ok(jsRes.body.includes('AudioEngine'), 'game.js should include Web Audio sound engine');
    assert.ok(jsRes.body.includes('g0861CalligraphyProgress'), 'game.js should include localStorage progress saving');

    const notFoundRes = await fetchUrl(port, '/nonexistent.txt');
    assert.strictEqual(notFoundRes.statusCode, 404);

    console.log('All G0861 Calligraphy Anemometer server and asset checks passed!');
    server.close();
  } catch (err) {
    console.error('Test failed:', err);
    server.close();
    process.exit(1);
  }
});
