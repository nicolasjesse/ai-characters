import { createYoga, createSchema } from "graphql-yoga";
import { createServer } from "node:http";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { useServer } from "graphql-ws/lib/use/ws";
import { WebSocketServer } from "ws";
import type { ExecutionArgs } from "graphql";
import "./env.js";
import { resolvers } from "./resolvers.js";
import { makeLoaders } from "./dataloader.js";

const __dirname = dirname(fileURLToPath(import.meta.url));
const typeDefs = readFileSync(join(__dirname, "schema.graphql"), "utf8");

const schema = createSchema({ typeDefs, resolvers });

const yoga = createYoga({
  schema,
  graphqlEndpoint: "/graphql",
  graphiql: { subscriptionsProtocol: "WS" },
  cors: { origin: "*", credentials: true },
  // Fresh loaders per request: DataLoader caches within a single operation,
  // so we must not share instances across requests (stale stats, etc.).
  context: () => ({ loaders: makeLoaders() }),
});

const httpServer = createServer(yoga);

const wsServer = new WebSocketServer({
  server: httpServer,
  path: yoga.graphqlEndpoint,
});

type Root = {
  execute: (args: ExecutionArgs) => ReturnType<ReturnType<typeof yoga.getEnveloped>["execute"]>;
  subscribe: (args: ExecutionArgs) => ReturnType<ReturnType<typeof yoga.getEnveloped>["subscribe"]>;
};

useServer(
  {
    execute: (args) => (args.rootValue as Root).execute(args),
    subscribe: (args) => (args.rootValue as Root).subscribe(args),
    onSubscribe: async (ctx, msg) => {
      const { schema, execute, subscribe, contextFactory, parse, validate } =
        yoga.getEnveloped({
          ...ctx,
          req: ctx.extra.request,
          socket: ctx.extra.socket,
          params: msg.payload,
        });

      const args: ExecutionArgs = {
        schema,
        operationName: msg.payload.operationName,
        document: parse(msg.payload.query),
        variableValues: msg.payload.variables,
        contextValue: await contextFactory(),
        rootValue: { execute, subscribe } satisfies Root,
      };

      const errors = validate(args.schema, args.document);
      if (errors.length) return errors;
      return args;
    },
  },
  wsServer,
);

const port = Number(process.env.PORT ?? 4000);
httpServer.listen(port, () => {
  console.log(`🎭 GraphQL ready at  http://localhost:${port}/graphql`);
  console.log(`📡 Subscriptions at  ws://localhost:${port}/graphql`);
});
