import { ConfigService } from '@nestjs/config';
import { TypeOrmModuleOptions } from '@nestjs/typeorm';
import pg from 'pg';

/**
 * Vercel lance plusieurs instances de l'API, chacune avec son pool, alors que le pooler Supabase
 * n'accorde que 15 connexions par défaut : chaque instance doit rester petite.
 */
const POOL_VERCEL = 3;
/** Au-delà, la requête échoue au lieu d'attendre sans fin une connexion libre. */
const ATTENTE_CONNEXION_MS = 10_000;

/**
 * Connexion à la base, partagée par les deux processus : l'API et le Worker du RAG.
 * Ils utilisent la même base Supabase (README RAG, 4.1).
 */
export function configurationTypeOrm(config: ConfigService, tailleDuPool?: number): TypeOrmModuleOptions {
  const isSsl =
    config.get<string>('NODE_ENV') === 'production' ||
    config.get<string>('DB_SSL') === 'true' ||
    config.get<boolean>('database.ssl') ||
    Boolean(config.get<string>('DATABASE_URL')?.includes('supabase.co'));

  const surVercel = Boolean(config.get<string>('VERCEL'));
  const poolParDefaut = config.get<string>('NODE_ENV') === 'production' ? 10 : 5;

  return {
    type: 'postgres',
    // TypeORM charge pg dynamiquement : sans cet import, Vercel ne l'embarque pas dans la fonction.
    driver: pg,
    url: config.get<string>('DATABASE_URL'),
    ssl: isSsl ? { rejectUnauthorized: false } : false,
    // Entités déclarées par les modules (forFeature), et non cherchées sur le disque : l'API est
    // livrée à Vercel en un seul fichier, sans *.entity.js ni __dirname.
    autoLoadEntities: true,
    synchronize: false,
    poolSize: tailleDuPool ?? (surVercel ? POOL_VERCEL : poolParDefaut),
    ...(surVercel && { connectTimeoutMS: ATTENTE_CONNEXION_MS }),
  };
}
