/** Transmis tel quel à TypeORM (option « driver ») : aucun type détaillé n'est nécessaire ici. */
declare module 'pg' {
  const pg: unknown;
  export default pg;
}
