import { pathToFileURL } from 'node:url';

const { startPrismaDevServer } = await import(pathToFileURL(process.argv[2]).href);
const server = await startPrismaDevServer({
  name: 'garantiyaid-team-dec1', persistenceMode: 'stateful',
  serverPort: 51343, databasePort: 51344, shadowDatabasePort: 51345, streamsPort: 51346,
});
console.log('Updated-app local database ready on port 51344.');
for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, async () => { await server.close(); process.exit(0); });
}
