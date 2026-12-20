import { join } from 'node:path';
import { describe, expect, it } from 'vite-plus/test';
import { checkNoSecretInPublicRuntimeConfig } from '../../../src/nuxt/post-checks/no-secret-in-public-runtime-config.js';
import { fixture, makeNuxtProject } from './helpers.js';

const RULE_ID = 'nuxt-doctor/security/no-secret-in-public-runtime-config';

describe('checkNoSecretInPublicRuntimeConfig', () => {
  it('returns [] when packageJsonPath is null', async () => {
    const dir = await fixture({
      'nuxt.config.ts':
        'export default defineNuxtConfig({ runtimeConfig: { public: { apiSecret: "" } } })',
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({ rootDirectory: dir, packageJsonPath: null }),
    );
    expect(issues).toEqual([]);
  });

  it('returns [] when there is no nuxt.config', async () => {
    const dir = await fixture({ 'package.json': '{"name":"x"}' });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('warns on a secret-named key under runtimeConfig.public', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      apiSecret: '',
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toHaveLength(1);
    const issue = issues[0]!;
    expect(issue.ruleId).toBe(RULE_ID);
    expect(issue.severity).toBe('error');
    expect(issue.message).toContain('apiSecret');
  });

  it('emits one diagnostic per offending public key with distinct positions', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      apiSecret: '',
      dbPassword: '',
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toHaveLength(2);
    const positions = issues.map((i) => `${i.line}:${i.column}`);
    expect(new Set(positions).size).toBe(2);
  });

  it('does not flag a non-secret public key', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: { apiBase: '/api' },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('does not flag a secret at the private root of runtimeConfig', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    apiSecret: '',
    public: { apiBase: '/api' },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('returns [] when runtimeConfig has no public block', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: { apiSecret: '' },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('returns [] when the config has no defineNuxtConfig object', async () => {
    const dir = await fixture({
      'nuxt.config.ts': 'export default {}',
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('returns [] when the default export is a non-defineNuxtConfig call', async () => {
    const dir = await fixture({
      'nuxt.config.ts':
        'export default someWrapper({ runtimeConfig: { public: { apiSecret: "" } } })',
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('returns [] when the config has no default export', async () => {
    const dir = await fixture({ 'nuxt.config.ts': 'const x = 1;\n' });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('returns [] when the default export is a bare identifier', async () => {
    const dir = await fixture({ 'nuxt.config.ts': 'export default config;\n' });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('returns [] when defineNuxtConfig is called with no argument', async () => {
    const dir = await fixture({
      'nuxt.config.ts': 'export default defineNuxtConfig();\n',
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('does not flag Paddle client-side tokens (public by design)', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `const SANDBOX = 'test_fake1234567890ab'
export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      paddleClientTokenLive: process.env.NUXT_PUBLIC_PADDLE_CLIENT_TOKEN_LIVE || '',
      paddleClientTokenSandbox: process.env.NUXT_PUBLIC_PADDLE_CLIENT_TOKEN_SANDBOX || SANDBOX,
      paddleClientToken: 'live_fake1234567890ab',
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('does not flag a Stripe publishable key (pk_ prefix)', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      stripeApiKey: 'pk_live_FAKE',
      stripeTestToken: 'pk_test_FAKE',
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('still flags a Stripe secret key (sk_ prefix) in the public block', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      stripeApiKey: 'sk_live_FAKE',
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]!.message).toContain('stripeApiKey');
  });

  it('still flags a Paddle API key hidden behind a client-token name', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      paddleClientTokenLive: 'pdl_live_apikey_fake',
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]!.message).toContain('paddleClientTokenLive');
  });

  it('still flags a Paddle API token name that is not the client token', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      paddleApiToken: process.env.PADDLE_API_TOKEN,
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]!.message).toContain('paddleApiToken');
  });

  it('does not flag a documented public token wrapped in a type assertion or non-null assertion', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      paddleClientToken: 'live_fake1234567890ab' as const,
      stripeApiKey: 'pk_test_FAKE'!,
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });

  it('still flags a non-string literal under a secret-named key', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      apiToken: 42,
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toHaveLength(1);
    expect(issues[0]!.message).toContain('apiToken');
  });

  it('still flags a public-token-named key with a non-documented value shape', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      paddleClientTokenLive: 'not-a-paddle-token',
      stripeApiKey: 'live_not_a_stripe_key',
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues.map((issue) => issue.message)).toEqual([
      expect.stringContaining('paddleClientTokenLive'),
      expect.stringContaining('stripeApiKey'),
    ]);
  });

  it('skips spread elements and computed keys in the public block', async () => {
    const dir = await fixture({
      'nuxt.config.ts': `export default defineNuxtConfig({
  runtimeConfig: {
    public: {
      ...base,
      ['apiBase']: '/api',
    },
  },
})`,
    });
    const issues = await checkNoSecretInPublicRuntimeConfig(
      makeNuxtProject({
        rootDirectory: dir,
        packageJsonPath: join(dir, 'package.json'),
      }),
    );
    expect(issues).toEqual([]);
  });
});
