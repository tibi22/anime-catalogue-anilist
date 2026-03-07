import { Request, Response } from 'express';
import fetch from 'cross-fetch';
import { config } from '../config';
import { tokenStore } from './storage';
import { createAnilistClient } from '../services/anilist-client';
import { logger } from '../utils/logger';
import { gql } from '@apollo/client';

const ANILIST_AUTH_URL = 'https://anilist.co/api/v2/oauth/authorize';
const ANILIST_TOKEN_URL = 'https://anilist.co/api/v2/oauth/token';

const VIEWER_QUERY = gql`
  query Viewer {
    Viewer {
      id
      name
    }
  }
`;

export async function handleLogin(req: Request, res: Response): Promise<void> {
  const authUrl = `${ANILIST_AUTH_URL}?client_id=${config.anilist.clientId}&redirect_uri=${encodeURIComponent(config.anilist.redirectUri)}&response_type=code`;

  logger.info('Redirecting to Anilist OAuth');
  logger.debug('Generated OAuth URL:', authUrl);
  res.redirect(authUrl);
}

export async function handleCallback(req: Request, res: Response): Promise<void> {
  const { code } = req.query;

  logger.info('Handling OAuth callback');

  if (!code || typeof code !== 'string') {
    logger.error('OAuth callback missing code parameter');
    res.status(400).send('Missing authorization code');
    return;
  }

  try {
    // Exchange code for token
    logger.info('Exchanging authorization code for access token');
    const tokenResponse = await fetch(ANILIST_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json'
      },
      body: JSON.stringify({
        grant_type: 'authorization_code',
        client_id: config.anilist.clientId,
        client_secret: config.anilist.clientSecret,
        redirect_uri: config.anilist.redirectUri,
        code
      })
    });

    if (!tokenResponse.ok) {
      throw new Error(`Token exchange failed: ${tokenResponse.statusText}`);
    }

    const tokenData = await tokenResponse.json();
    const accessToken = tokenData.access_token;

    // Fetch user info
    logger.info('Fetching user info from Anilist');
    const client = createAnilistClient(accessToken);
    const { data } = await client.query({ query: VIEWER_QUERY });

    if (!data?.Viewer) {
      throw new Error('Failed to fetch user info');
    }

    // Generate config ID and store token
    const configId = tokenStore.generateConfigId();
    tokenStore.set(configId, {
      accessToken,
      userId: data.Viewer.id,
      userName: data.Viewer.name,
      createdAt: new Date()
    });

    logger.info(`User ${data.Viewer.name} authenticated successfully`);

    // Return install URL
    const installUrl = `${config.server.baseUrl}/${configId}/manifest.json`;
    res.send(`
      <html>
        <head><title>Anilist Addon - Success</title></head>
        <body style="font-family: sans-serif; max-width: 600px; margin: 50px auto; padding: 20px;">
          <h1>Authentication Successful!</h1>
          <p>Welcome, <strong>${data.Viewer.name}</strong>!</p>
          <p>Click the button below to install the addon in Stremio:</p>
          <a href="${installUrl}" style="display: inline-block; padding: 10px 20px; background: #8B5CF6; color: white; text-decoration: none; border-radius: 5px;">Install Addon</a>
          <hr style="margin: 30px 0;">
          <p style="font-size: 0.9em; color: #666;">Or copy this URL manually:</p>
          <pre style="background: #f5f5f5; padding: 10px; border-radius: 5px; overflow-x: auto;">${installUrl}</pre>
        </body>
      </html>
    `);
  } catch (error) {
    logger.error('OAuth callback error:', error);
    res.status(500).send('Authentication failed. Please try again.');
  }
}
