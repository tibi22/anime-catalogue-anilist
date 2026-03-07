import * as dotenv from 'dotenv';

dotenv.config();

interface Config {
  anilist: {
    clientId: string;
    clientSecret: string;
    redirectUri: string;
  };
  server: {
    port: number;
    baseUrl: string;
  };
  cache: {
    ttlSeconds: number;
  };
  logging: {
    level: string;
  };
}

function loadConfig(): Config {
  const requiredEnvVars = [
    'ANILIST_CLIENT_ID',
    'ANILIST_CLIENT_SECRET',
    'ANILIST_REDIRECT_URI'
  ];

  for (const envVar of requiredEnvVars) {
    if (!process.env[envVar]) {
      throw new Error(`Missing required environment variable: ${envVar}`);
    }
  }

  return {
    anilist: {
      clientId: process.env.ANILIST_CLIENT_ID!,
      clientSecret: process.env.ANILIST_CLIENT_SECRET!,
      redirectUri: process.env.ANILIST_REDIRECT_URI!
    },
    server: {
      port: parseInt(process.env.PORT || '3000', 10),
      baseUrl: process.env.BASE_URL || 'http://localhost:3000'
    },
    cache: {
      ttlSeconds: parseInt(process.env.CACHE_TTL_SECONDS || '900', 10)
    },
    logging: {
      level: process.env.LOG_LEVEL || 'info'
    }
  };
}

export const config = loadConfig();
