import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { REPORT_LANGUAGES, REPORT_UI_STRINGS } from '../src/data/reportLocales';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const ROOT_DIR = process.cwd();

describe('Static Assets, Metadata & Localization Integrity', () => {
  it('has homepage hero video and all required crop/specimen image assets', () => {
    const heroVideo = path.join(ROOT_DIR, 'public/hero-agriculture.mp4');
    assert.ok(fs.existsSync(heroVideo), 'public/hero-agriculture.mp4 must exist');
    assert.ok(fs.statSync(heroVideo).size > 100_000, 'Hero video must not be empty');

    const expectedImages = [
      'hero_smart_farm_1797580083061.jpg',
      'scanner_specimen_healthy_1797580085651.jpg',
      'library_maize_crop_1797580085665.jpg',
      'library_wheat_crop_1797580086415.jpg',
      'library_rice_paddy_1797580087223.jpg',
    ];
    for (const file of expectedImages) {
      const fullPath = path.join(ROOT_DIR, 'src/assets/images', file);
      assert.ok(fs.existsSync(fullPath), `Missing image asset: ${file}`);
      assert.ok(fs.statSync(fullPath).size > 1000, `Image asset too small: ${file}`);
    }
  });

  it('syncs index.html metadata with metadata.json and loads multilingual fonts', () => {
    const html = fs.readFileSync(path.join(ROOT_DIR, 'index.html'), 'utf8');
    const meta = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'metadata.json'), 'utf8'));

    assert.ok(meta.name && meta.name.includes('VerdantAI'), 'metadata.json name should include VerdantAI');
    assert.ok(html.includes('<title>VerdantAI'), 'index.html title should include VerdantAI');
    assert.ok(meta.description && html.includes(meta.description), 'index.html description should match metadata.json');
    assert.ok(html.includes('Noto+Nastaliq+Urdu'), 'Urdu Nastaliq font must be configured');
    assert.ok(html.includes('Noto+Naskh+Arabic'), 'Arabic/Sindhi Naskh font must be configured');
  });

  it('defines complete localization metadata and UI strings for all 4 supported languages', () => {
    const codes = REPORT_LANGUAGES.map((l) => l.code);
    assert.deepEqual(codes, ['en', 'ur', 'roman-ur', 'sd']);

    const dirMap = Object.fromEntries(REPORT_LANGUAGES.map((l) => [l.code, l.dir]));
    assert.equal(dirMap.en, 'ltr');
    assert.equal(dirMap['roman-ur'], 'ltr');
    assert.equal(dirMap.ur, 'rtl');
    assert.equal(dirMap.sd, 'rtl');

    const baseKeys = Object.keys(REPORT_UI_STRINGS.en).sort();
    for (const code of codes) {
      const strings = REPORT_UI_STRINGS[code];
      assert.deepEqual(Object.keys(strings).sort(), baseKeys, `Missing UI string keys for ${code}`);
      for (const [k, v] of Object.entries(strings)) {
        assert.equal(typeof v, 'string');
        assert.ok(v.trim().length > 0, `Empty UI string ${code}.${k}`);
      }
    }
  });
});

describe('Live Backend API, Security Headers & Streaming Endpoints', () => {
  it('returns healthy AI status and hardened security headers without CORS reflection', async () => {
    const res = await fetch(`${BASE_URL}/api/health`, {
      headers: { Origin: 'https://untrusted.example.com' },
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-powered-by'), null);
    assert.equal(res.headers.get('access-control-allow-origin'), null);

    const data = (await res.json()) as { ok: boolean; aiConfigured: boolean };
    assert.equal(data.ok, true);
    assert.equal(data.aiConfigured, true);
  });

  it('returns JSON 404 for unknown API paths and JSON 400 for malformed JSON bodies', async () => {
    const notFoundRes = await fetch(`${BASE_URL}/api/does-not-exist`);
    assert.equal(notFoundRes.status, 404);
    const notFoundBody = (await notFoundRes.json()) as { error?: string };
    assert.ok(notFoundBody.error);

    const badJsonRes = await fetch(`${BASE_URL}/api/analyze-plant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: '{"brokenJson": ',
    });
    assert.equal(badJsonRes.status, 400);
    const badJsonBody = (await badJsonRes.json()) as { error?: string };
    assert.match(badJsonBody.error || '', /malformed json/i);
  });

  it('serves homepage background video cleanly with HTTP 206 byte-range support', async () => {
    const res = await fetch(`${BASE_URL}/hero-agriculture.mp4`, {
      headers: { Range: 'bytes=0-1023' },
    });
    assert.equal(res.status, 206);
    assert.match(res.headers.get('content-type') || '', /video\/mp4/);
    assert.match(res.headers.get('content-range') || '', /^bytes 0-1023\/\d+/);
    const buf = new Uint8Array(await res.arrayBuffer());
    assert.equal(buf.length, 1024);
  });

  it('validates /api/analyze-plant payloads and rejects invalid or oversized images', async () => {
    const missingRes = await fetch(`${BASE_URL}/api/analyze-plant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });
    assert.equal(missingRes.status, 400);

    const badBase64Res = await fetch(`${BASE_URL}/api/analyze-plant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: 'not!valid@base64#chars$$', mimeType: 'image/jpeg' }),
    });
    assert.equal(badBase64Res.status, 400);

    const tooLargeBase64 = 'A'.repeat(14_000_000);
    const oversizedRes = await fetch(`${BASE_URL}/api/analyze-plant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ imageBase64: tooLargeBase64, mimeType: 'image/jpeg' }),
    });
    assert.equal(oversizedRes.status, 413);
  });

  it('analyzes a real plant photograph via /api/analyze-plant', async () => {
    const sampleImgPath = path.join(
      ROOT_DIR,
      'src/assets/images/scanner_specimen_healthy_1797580085651.jpg'
    );
    const base64 = fs.readFileSync(sampleImgPath).toString('base64');

    const res = await fetch(`${BASE_URL}/api/analyze-plant`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        imageBase64: base64,
        mimeType: 'image/jpeg',
        notes: 'Morning greenhouse inspection leaf',
      }),
    });
    assert.equal(res.status, 200);
    const payload = (await res.json()) as { analysis: Record<string, unknown> };
    assert.equal(payload.analysis.isClearImage, true);
    assert.ok(typeof payload.analysis.plantName === 'string' && payload.analysis.plantName.length > 0);
    assert.ok(typeof payload.analysis.species === 'string' && payload.analysis.species.length > 0);
    assert.ok(typeof payload.analysis.summary === 'string' && payload.analysis.summary.length > 0);
  });

  it('validates /api/translate-report and translates reports cleanly into Urdu, Roman Urdu, and Sindhi', async () => {
    const sampleAnalysis = {
      isClearImage: true,
      clarityMessage: '',
      plantName: 'Heirloom Tomato',
      species: 'Solanum lycopersicum',
      healthCondition: 'Potentially Infected',
      diseaseIdentification: 'Possible Early Blight (Alternaria solani)',
      diseaseSeverity: 'Moderate',
      diagnosisConfidence: 'likely',
      summary: 'Lower leaves show dark concentric ring spots typical of early blight.',
      possibleDiseases: ['Early Blight (Alternaria solani)'],
      visibleSymptoms: ['Dark brown circular lesions with yellow halos on older leaves'],
      possibleCauses: ['Warm humid weather and overhead splash irrigation'],
      recommendedTreatment: ['Prune affected lower leaves and apply copper fungicide'],
      preventionMethods: ['Water at root zone early in the morning and mulch soil'],
      wateringRecommendations: 'Deliver 25 mm weekly at soil base avoiding foliage.',
      fertilizerRecommendations: 'Apply balanced 5-10-10 fertilizer after pruning.',
      additionalCare: 'Sanitize pruning shears between plants.',
    };

    const invalidLangRes = await fetch(`${BASE_URL}/api/translate-report`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ analysis: sampleAnalysis, targetLanguage: 'fr' }),
    });
    assert.equal(invalidLangRes.status, 400);

    for (const targetLanguage of ['ur', 'roman-ur', 'sd'] as const) {
      const res = await fetch(`${BASE_URL}/api/translate-report`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          analysis: sampleAnalysis,
          targetLanguage,
          fieldNotes: 'Watered every two days.',
        }),
      });
      assert.equal(res.status, 200, `Translation failed for ${targetLanguage}`);
      const payload = (await res.json()) as {
        translation: {
          plantName: string;
          species: string;
          summary: string;
          recommendedTreatment: string[];
          wateringRecommendations: string;
        };
      };
      assert.equal(payload.translation.species, 'Solanum lycopersicum');
      assert.ok(payload.translation.plantName.trim().length > 0);
      assert.ok(payload.translation.summary.trim().length > 0);
      assert.ok(payload.translation.recommendedTreatment.length > 0);

      if (targetLanguage === 'sd') {
        const joined = JSON.stringify(payload.translation);
        assert.equal(
          /[\u0900-\u097F]/.test(joined),
          false,
          `Sindhi output must not contain Devanagari characters: ${joined}`
        );
      }
    }
  });

  it('validates /api/agribot input and streams live SSE deltas ending with done', async () => {
    const badRes = await fetch(`${BASE_URL}/api/agribot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: [] }),
    });
    assert.equal(badRes.status, 400);

    const streamRes = await fetch(`${BASE_URL}/api/agribot`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        messages: [{ role: 'user', content: 'Give 2 brief tips to prevent tomato early blight.' }],
        farmContext: 'Silty Clay Loam, Zone 7b',
      }),
    });
    assert.equal(streamRes.status, 200);
    assert.match(streamRes.headers.get('content-type') || '', /text\/event-stream/);

    const sseText = await streamRes.text();
    assert.ok(sseText.includes('"type":"delta"'), 'SSE response should include delta events');
    assert.ok(sseText.includes('"type":"done"'), 'SSE response should terminate with done event');
  });
});

describe('Vercel Production Configuration & Built Output Verification', () => {
  it('validates vercel.json build, outputDirectory, functions, and non-API SPA rewrite', () => {
    const vercelCfg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'vercel.json'), 'utf8')) as {
      framework: string;
      buildCommand: string;
      outputDirectory: string;
      functions: Record<string, { maxDuration: number }>;
      rewrites: Array<{ source: string; destination: string }>;
    };
    assert.equal(vercelCfg.framework, 'vite');
    assert.equal(vercelCfg.buildCommand, 'npm run build');
    assert.equal(vercelCfg.outputDirectory, 'dist');
    assert.ok(vercelCfg.functions['api/analyze-plant.ts']?.maxDuration >= 30);
    assert.ok(vercelCfg.functions['api/translate-report.ts']?.maxDuration >= 30);
    assert.ok(vercelCfg.functions['api/agribot.ts']?.maxDuration >= 30);
    assert.ok(vercelCfg.rewrites.some((r) => r.destination === '/index.html' && r.source.includes('(?!api/')));
  });

  it('serves built dist/ index.html, hashed JS/CSS chunks, hero video, and images via Vercel API handler + static dist', async () => {
    const distDir = path.join(ROOT_DIR, 'dist');
    const distIndex = path.join(distDir, 'index.html');
    assert.ok(fs.existsSync(distIndex), 'dist/index.html must exist after npm run build');

    const html = fs.readFileSync(distIndex, 'utf8');
    const scriptMatch = html.match(/src="(\/assets\/[^"]+\.js)"/);
    const cssMatch = html.match(/href="(\/assets\/[^"]+\.css)"/);
    assert.ok(scriptMatch?.[1], 'Built dist/index.html must reference bundled JS');
    assert.ok(cssMatch?.[1], 'Built dist/index.html must reference bundled CSS');

    assert.ok(fs.existsSync(path.join(distDir, scriptMatch[1].slice(1))));
    assert.ok(fs.existsSync(path.join(distDir, cssMatch[1].slice(1))));
    assert.ok(fs.existsSync(path.join(distDir, 'hero-agriculture.mp4')));
    assert.ok(fs.existsSync(path.join(distDir, 'src/assets/images/hero_smart_farm_1797580083061.jpg')));

    const { default: apiHandler } = await import('../api/health');
    const { default: express } = await import('express');
    const http = await import('node:http');

    const prodApp = express();
    prodApp.get('/api/health', (req, res) => {
      void apiHandler(req, res);
    });
    prodApp.use(express.static(distDir));
    prodApp.use((_req, res) => {
      res.sendFile(distIndex);
    });

    const srv = http.createServer(prodApp);
    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const addr = srv.address() as { port: number };
    const prodUrl = `http://127.0.0.1:${addr.port}`;

    try {
      const homeRes = await fetch(`${prodUrl}/`);
      assert.equal(homeRes.status, 200);
      assert.ok((await homeRes.text()).includes('VerdantAI'));

      const spaRes = await fetch(`${prodUrl}/scanner`);
      assert.equal(spaRes.status, 200);
      assert.ok((await spaRes.text()).includes('<div id="root"></div>'));

      const jsRes = await fetch(`${prodUrl}${scriptMatch[1]}`);
      assert.equal(jsRes.status, 200);
      assert.match(jsRes.headers.get('content-type') || '', /javascript/);

      const cssRes = await fetch(`${prodUrl}${cssMatch[1]}`);
      assert.equal(cssRes.status, 200);
      assert.match(cssRes.headers.get('content-type') || '', /css/);

      const imgRes = await fetch(`${prodUrl}/src/assets/images/hero_smart_farm_1797580083061.jpg`);
      assert.equal(imgRes.status, 200);

      const healthRes = await fetch(`${prodUrl}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthBody = (await healthRes.json()) as { ok: boolean; aiConfigured: boolean };
      assert.equal(healthBody.ok, true);
      assert.equal(healthBody.aiConfigured, true);
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });

  it('runs standalone Vercel api/analyze-plant handler cleanly for raw JSON, pre-parsed bodies, MIME checks, and live plant scan', async () => {
    const { default: analyzeHandler } = await import('../api/analyze-plant');
    const http = await import('node:http');

    const srv = http.createServer((req, res) => {
      if (req.headers['x-preparse'] === '1') {
        const chunks: Buffer[] = [];
        req.on('data', (c: Buffer) => chunks.push(c));
        req.on('end', () => {
          (req as typeof req & { body?: unknown }).body = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          void analyzeHandler(req, res);
        });
        return;
      }
      void analyzeHandler(req, res);
    });

    await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
    const addr = srv.address() as { port: number };
    const fnUrl = `http://127.0.0.1:${addr.port}/api/analyze-plant`;

    try {
      const getRes = await fetch(fnUrl);
      assert.equal(getRes.status, 405);

      const badMimeRes = await fetch(fnUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: 'A'.repeat(64),
          mimeType: 'image/gif',
        }),
      });
      assert.equal(badMimeRes.status, 400);
      const badMimeBody = (await badMimeRes.json()) as { code?: string };
      assert.equal(badMimeBody.code, 'INVALID_IMAGE');

      const sampleImgPath = path.join(
        ROOT_DIR,
        'src/assets/images/scanner_specimen_healthy_1797580085651.jpg'
      );
      const base64 = fs.readFileSync(sampleImgPath).toString('base64');

      const preParsedRes = await fetch(fnUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-preparse': '1' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: 'image/jpeg',
          notes: 'Pre-parsed body test',
        }),
      });
      assert.equal(preParsedRes.status, 200);
      const preParsedBody = (await preParsedRes.json()) as { analysis: { isClearImage: boolean; plantName: string } };
      assert.equal(preParsedBody.analysis.isClearImage, true);
      assert.ok(preParsedBody.analysis.plantName.length > 0);
    } finally {
      await new Promise<void>((resolve) => srv.close(() => resolve()));
    }
  });

  it('classifies @google/genai RPC body errors accurately and redacts key patterns', async () => {
    const { formatGeminiError, redactSecrets } = await import('../api/_lib/agriHandlers');

    const invalidKeyErr = Object.assign(new Error('400 API error occurred'), {
      status: 400,
      body: JSON.stringify([
        {
          error: {
            code: 400,
            message: 'API key not valid. Please pass a valid API key.',
            status: 'INVALID_ARGUMENT',
            details: [{ reason: 'API_KEY_INVALID' }],
          },
        },
      ]),
    });
    const invalidMapped = formatGeminiError(invalidKeyErr, 'req_test1');
    assert.equal(invalidMapped.status, 401);
    assert.equal(invalidMapped.code, 'INVALID_API_KEY');

    const rateErr = Object.assign(new Error('429'), {
      status: 429,
      body: JSON.stringify({ error: { code: 429, status: 'RESOURCE_EXHAUSTED', message: 'Quota hit' } }),
    });
    assert.equal(formatGeminiError(rateErr, 'req_test2').status, 429);

    const unauthErr = Object.assign(new Error('403'), {
      status: 403,
      body: JSON.stringify({ error: { code: 403, status: 'PERMISSION_DENIED', message: 'Denied' } }),
    });
    assert.equal(formatGeminiError(unauthErr, 'req_test3').status, 403);

    const timeoutErr = Object.assign(new Error('Request timed out.'), { name: 'APIConnectionTimeoutError' });
    const timeoutMapped = formatGeminiError(timeoutErr, 'req_test4');
    assert.equal(timeoutMapped.status, 504);
    assert.equal(timeoutMapped.code, 'GEMINI_TIMEOUT');

    const modelErr = Object.assign(new Error('404'), {
      status: 404,
      body: JSON.stringify({ error: { code: 404, status: 'NOT_FOUND', message: 'Model not found' } }),
    });
    const modelMapped = formatGeminiError(modelErr, 'req_test5');
    assert.equal(modelMapped.status, 400);
    assert.equal(modelMapped.code, 'GEMINI_MODEL_ERROR');

    const redacted = redactSecrets('Failed with AIzaSyDUMMY12345678901234567890 and key=secret123');
    assert.equal(redacted.includes('AIzaSy'), false);
    assert.equal(redacted.includes('secret123'), false);
  });

  it('handles missing, placeholder, quoted, and invalid GEMINI_API_KEY cleanly without leaking keys', async () => {
    const { resolveGeminiApiKey } = await import('../api/_lib/agriHandlers');
    const { default: analyzeHandler } = await import('../api/analyze-plant');
    const { default: healthHandler } = await import('../api/health');
    const http = await import('node:http');

    const originalKey = process.env.GEMINI_API_KEY;
    try {
      process.env.GEMINI_API_KEY = '';
      assert.equal(resolveGeminiApiKey(), null);

      process.env.GEMINI_API_KEY = 'MY_GEMINI_API_KEY';
      assert.equal(resolveGeminiApiKey(), null);

      process.env.GEMINI_API_KEY = 'YOUR_GEMINI_API_KEY';
      assert.equal(resolveGeminiApiKey(), null);

      process.env.GEMINI_API_KEY = '"AIzaSyQuotedSampleKey1234567890"';
      assert.equal(resolveGeminiApiKey(), 'AIzaSyQuotedSampleKey1234567890');

      const srv = http.createServer((req, res) => {
        if (req.url === '/api/health') {
          void healthHandler(req, res);
          return;
        }
        void analyzeHandler(req, res);
      });
      await new Promise<void>((resolve) => srv.listen(0, '127.0.0.1', resolve));
      const addr = srv.address() as { port: number };
      const fnBase = `http://127.0.0.1:${addr.port}`;

      try {
        process.env.GEMINI_API_KEY = '';
        const hRes = await fetch(`${fnBase}/api/health`);
        assert.equal(hRes.status, 200);
        const hJson = (await hRes.json()) as { aiConfigured: boolean; missingEnvVars?: string[] };
        assert.equal(hJson.aiConfigured, false);
        assert.deepEqual(hJson.missingEnvVars, ['GEMINI_API_KEY']);

        const missingRes = await fetch(`${fnBase}/api/analyze-plant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: 'A'.repeat(64), mimeType: 'image/png' }),
        });
        assert.equal(missingRes.status, 503);
        const missingJson = (await missingRes.json()) as { code: string; error: string };
        assert.equal(missingJson.code, 'MISSING_API_KEY');
        assert.match(missingJson.error, /GEMINI_API_KEY/);

        const fakeInvalidKey = 'AIzaSyInvalidKeyTest123456789012345';
        process.env.GEMINI_API_KEY = fakeInvalidKey;
        const sampleImgPath = path.join(
          ROOT_DIR,
          'src/assets/images/scanner_specimen_healthy_1797580085651.jpg'
        );
        const base64 = fs.readFileSync(sampleImgPath).toString('base64');

        const invalidRes = await fetch(`${fnBase}/api/analyze-plant`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageBase64: base64, mimeType: 'image/webp' }),
        });
        assert.equal(invalidRes.status, 401);
        const invalidText = await invalidRes.text();
        assert.equal(invalidText.includes(fakeInvalidKey), false);
        const invalidJson = JSON.parse(invalidText) as { code: string; error: string };
        assert.equal(invalidJson.code, 'INVALID_API_KEY');
      } finally {
        await new Promise<void>((resolve) => srv.close(() => resolve()));
      }
    } finally {
      if (originalKey === undefined) {
        delete process.env.GEMINI_API_KEY;
      } else {
        process.env.GEMINI_API_KEY = originalKey;
      }
    }
  });

  it('never leaks GEMINI_API_KEY or AIza patterns into built client assets', () => {
    const assetsDir = path.join(ROOT_DIR, 'dist/assets');
    assert.ok(fs.existsSync(assetsDir), 'dist/assets directory must exist');
    for (const file of fs.readdirSync(assetsDir)) {
      if (!file.endsWith('.js')) continue;
      const content = fs.readFileSync(path.join(assetsDir, file), 'utf8');
      assert.equal(/AIza[0-9A-Za-z_-]{15,}/.test(content), false, `API key pattern found in ${file}`);
      assert.equal(content.includes('VITE_GEMINI_API_KEY'), false, `VITE_GEMINI_API_KEY found in ${file}`);
    }
  });
});

describe('Server Startup, Port Conflict (EADDRINUSE) & Vite HMR Verification', () => {
  it('resolves PORT/HOST env and CLI flags cleanly with safe fallback', async () => {
    const { resolveServerConfig } = await import('../server');
    const def = resolveServerConfig(['node', 'server.ts'], { NODE_ENV: 'development' });
    assert.equal(def.port, 3000);
    assert.equal(def.host, '0.0.0.0');
    assert.equal(def.isProduction, false);

    const cli = resolveServerConfig(
      ['node', 'server.ts', '--port', '4123', '--host=127.0.0.1'],
      { NODE_ENV: 'production', PORT: '9999' }
    );
    assert.equal(cli.port, 4123);
    assert.equal(cli.host, '127.0.0.1');
    assert.equal(cli.isProduction, true);
  });

  it('detects running server on port 3000 and aborts duplicate startup cleanly without EADDRINUSE crash or port 24678 conflict', async () => {
    const { checkPortAvailability, probeExistingHealthServer, formatPortConflictMessage } = await import('../server');
    const { spawnSync } = await import('node:child_process');

    const status = await checkPortAvailability(3000, '0.0.0.0');
    assert.equal(status.available, false);
    if (!status.available) {
      assert.equal(status.code, 'EADDRINUSE');
    }

    const probe = await probeExistingHealthServer(3000);
    assert.equal(probe.runningVerdantAI, true);

    const msg = formatPortConflictMessage(3000, '0.0.0.0', probe);
    assert.match(msg, /already running on http:\/\/localhost:3000/i);

    const dup = spawnSync(process.execPath, ['--import', 'tsx', 'server.ts'], {
      cwd: ROOT_DIR,
      env: { ...process.env, PORT: '3000', HOST: '0.0.0.0' },
      encoding: 'utf8',
      timeout: 8000,
    });
    assert.equal(dup.status, 1);
    assert.match(dup.stderr, /\[Server Startup Aborted\]/);
    assert.equal(dup.stderr.includes('24678'), false);
    assert.equal(dup.stderr.includes('Unhandled'), false);
  });

  it('boots dev server on an available port with Vite HMR attached to httpServer (not 24678) and shuts down cleanly', async () => {
    const net = await import('node:net');
    const { startServer } = await import('../server');

    const freePort = await new Promise<number>((resolve, reject) => {
      const s = net.createServer();
      s.listen(0, '127.0.0.1', () => {
        const addr = s.address() as { port: number };
        s.close(() => resolve(addr.port));
      });
      s.on('error', reject);
    });

    const prevDisableHmr = process.env.DISABLE_HMR;
    process.env.DISABLE_HMR = 'false';

    let handle: Awaited<ReturnType<typeof startServer>> | undefined;
    try {
      handle = await startServer({ port: freePort, host: '127.0.0.1', isProduction: false });

      // Port 24678 must NOT have been claimed by Vite HMR
      const port24678 = await new Promise<boolean>((resolve) => {
        const p = net.createServer();
        p.once('error', () => resolve(false));
        p.listen(24678, '127.0.0.1', () => p.close(() => resolve(true)));
      });
      assert.equal(port24678, true, 'Vite HMR should attach to httpServer instead of binding port 24678');

      const healthRes = await fetch(`http://127.0.0.1:${freePort}/api/health`);
      assert.equal(healthRes.status, 200);
      const healthJson = (await healthRes.json()) as { ok: boolean };
      assert.equal(healthJson.ok, true);

      const pageRes = await fetch(`http://127.0.0.1:${freePort}/`);
      assert.equal(pageRes.status, 200);
      const html = await pageRes.text();
      assert.ok(html.includes('@vite/client'), 'Vite HMR client must be injected when DISABLE_HMR=false');
      assert.ok(html.includes('/src/index.css'), 'Direct stylesheet link must exist in HTML');

      const cssLinkRes = await fetch(`http://127.0.0.1:${freePort}/src/index.css`, {
        headers: { Accept: 'text/css,*/*;q=0.1' },
      });
      assert.equal(cssLinkRes.status, 200);
      assert.match(cssLinkRes.headers.get('content-type') || '', /text\/css/);
      const cssBody = await cssLinkRes.text();
      assert.ok(cssBody.includes('.flex') && cssBody.includes('.hidden') && cssBody.includes('.object-cover'));
    } finally {
      if (handle) {
        await handle.shutdown('TEST_CLEANUP');
      }
      if (prevDisableHmr === undefined) {
        delete process.env.DISABLE_HMR;
      } else {
        process.env.DISABLE_HMR = prevDisableHmr;
      }
    }
  });

  it('prevents duplicate hero poster/video rendering and returns 404 (not HTML) for missing /assets/*.css in production', async () => {
    const homeSrc = fs.readFileSync(path.join(ROOT_DIR, 'src/components/HomePage.tsx'), 'utf8');
    assert.ok(
      homeSrc.includes('{videoFailed ? (') && !homeSrc.includes('{!videoFailed && ('),
      'HeroVideoLayer must render either fallback img OR video, never both simultaneously'
    );

    const net = await import('node:net');
    const { startServer } = await import('../server');
    const freePort = await new Promise<number>((resolve, reject) => {
      const s = net.createServer();
      s.listen(0, '127.0.0.1', () => {
        const addr = s.address() as { port: number };
        s.close(() => resolve(addr.port));
      });
      s.on('error', reject);
    });

    const handle = await startServer({ port: freePort, host: '127.0.0.1', isProduction: true });
    try {
      const missingCss = await fetch(`http://127.0.0.1:${freePort}/assets/missing-stale.css`);
      assert.equal(missingCss.status, 404);
      assert.equal((missingCss.headers.get('content-type') || '').includes('text/html'), false);

      const spaRoute = await fetch(`http://127.0.0.1:${freePort}/scanner`);
      assert.equal(spaRoute.status, 200);
      assert.match(spaRoute.headers.get('content-type') || '', /text\/html/);
    } finally {
      await handle.shutdown('TEST_PROD_CLEANUP');
    }
  });
});
