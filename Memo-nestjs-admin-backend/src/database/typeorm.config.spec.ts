import { ConfigService } from '@nestjs/config';
import { configurationTypeOrm } from './typeorm.config';

const config = (valeurs: Record<string, string>) =>
  ({ get: (cle: string) => valeurs[cle] }) as unknown as ConfigService;

describe('configurationTypeOrm : taille du pool', () => {
  it('reste petite sur Vercel, avec une attente bornée', () => {
    expect(configurationTypeOrm(config({ NODE_ENV: 'production', VERCEL: '1' }))).toMatchObject({
      poolSize: 3,
      connectTimeoutMS: 10_000,
    });
  });

  it('ne change pas ailleurs, et respecte la taille demandée par le Worker', () => {
    const production = configurationTypeOrm(config({ NODE_ENV: 'production' }));
    expect(production).toMatchObject({ poolSize: 10 });
    expect(production).not.toHaveProperty('connectTimeoutMS');
    expect(configurationTypeOrm(config({}))).toMatchObject({ poolSize: 5 });
    expect(configurationTypeOrm(config({ NODE_ENV: 'production' }), 2)).toMatchObject({ poolSize: 2 });
  });
});
