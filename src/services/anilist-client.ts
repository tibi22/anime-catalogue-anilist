import { ApolloClient, InMemoryCache, HttpLink, ApolloLink } from '@apollo/client/core';
import fetch from 'cross-fetch';
import { logger } from '../utils/logger';

const ANILIST_API_URL = 'https://graphql.anilist.co';

export function createAnilistClient(accessToken?: string): ApolloClient<any> {
  const httpLink = new HttpLink({
    uri: ANILIST_API_URL,
    fetch
  });

  const authLink = new ApolloLink((operation, forward) => {
    if (accessToken) {
      operation.setContext({
        headers: {
          authorization: `Bearer ${accessToken}`,
        }
      });
    }
    return forward(operation);
  });

  const errorLink = new ApolloLink((operation, forward) => {
    return forward(operation).map(response => {
      logger.debug(`GraphQL operation ${operation.operationName} completed`);
      return response;
    });
  });

  return new ApolloClient({
    link: ApolloLink.from([errorLink, authLink, httpLink]),
    cache: new InMemoryCache(),
    defaultOptions: {
      query: {
        fetchPolicy: 'network-only',
        errorPolicy: 'all'
      }
    }
  });
}
