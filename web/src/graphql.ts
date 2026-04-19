import {
  Client,
  cacheExchange,
  fetchExchange,
  subscriptionExchange,
} from "urql";
import { createClient as createWSClient } from "graphql-ws";

const HTTP_URL = "http://localhost:4000/graphql";
const WS_URL = "ws://localhost:4000/graphql";

const wsClient = createWSClient({ url: WS_URL });

export const client = new Client({
  url: HTTP_URL,
  exchanges: [
    cacheExchange,
    fetchExchange,
    subscriptionExchange({
      forwardSubscription: (operation) => ({
        subscribe: (sink) => ({
          unsubscribe: wsClient.subscribe(
            { ...operation, query: operation.query ?? "" },
            sink,
          ),
        }),
      }),
    }),
  ],
});
