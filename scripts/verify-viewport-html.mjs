const BASE_URL = process.env.VIEWPORT_BASE_URL ?? 'http://127.0.0.1:3000';

const CASES = [
  {
    name: 'iPhone Safari normal UA',
    headers: {
      'user-agent':
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
    },
    expectIncludes: ['width=device-width', 'initial-scale=1'],
    expectExcludes: ['width=1200'],
  },
  {
    name: 'iPhone Safari Request Desktop Website UA',
    headers: {
      'user-agent':
        'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
    },
    expectIncludes: ['width=1200'],
    expectExcludes: ['width=device-width', 'initial-scale=1', 'maximum-scale=1'],
  },
  {
    name: 'Android Chrome mobile UA',
    headers: {
      'user-agent':
        'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.64 Mobile Safari/537.36',
    },
    expectIncludes: ['width=device-width', 'initial-scale=1'],
    expectExcludes: ['width=1200'],
  },
  {
    name: 'Android Chrome Desktop site UA',
    headers: {
      'user-agent':
        'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.64 Safari/537.36',
      'sec-ch-ua-mobile': '?0',
    },
    expectIncludes: ['width=1200'],
    expectExcludes: ['width=device-width', 'initial-scale=1', 'maximum-scale=1'],
  },
  {
    name: 'Real desktop Chrome UA',
    headers: {
      'user-agent':
        'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.6261.64 Safari/537.36',
      'sec-ch-ua-mobile': '?0',
    },
    expectIncludes: ['width=1200'],
    expectExcludes: ['width=device-width', 'initial-scale=1'],
  },
];

function extractViewport(html) {
  const match = html.match(/<meta[^>]*name=["']viewport["'][^>]*>/i);
  if (!match) return null;
  const content = match[0].match(/content=["']([^"']+)["']/i);
  return content?.[1] ?? match[0];
}

let failed = 0;

for (const testCase of CASES) {
  const response = await fetch(BASE_URL, { headers: testCase.headers });
  const html = await response.text();
  const viewport = extractViewport(html);

  if (!response.ok || !viewport) {
    failed += 1;
    console.error(`FAIL ${testCase.name}: status=${response.status} viewport=${viewport}`);
    continue;
  }

  const missing = testCase.expectIncludes.filter((part) => !viewport.includes(part));
  const unexpected = testCase.expectExcludes.filter((part) => viewport.includes(part));

  if (missing.length || unexpected.length) {
    failed += 1;
    console.error(`FAIL ${testCase.name}`);
    console.error(`  viewport: ${viewport}`);
    if (missing.length) console.error(`  missing: ${missing.join(', ')}`);
    if (unexpected.length) console.error(`  unexpected: ${unexpected.join(', ')}`);
    continue;
  }

  console.log(`PASS ${testCase.name}: ${viewport}`);
}

if (failed) {
  process.exit(1);
}
