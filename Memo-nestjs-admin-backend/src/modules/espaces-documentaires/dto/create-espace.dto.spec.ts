import { ValidationPipe } from '@nestjs/common';
import { CreateEspaceDto } from './create-espace.dto';
import { UpdateEspaceDto } from './update-espace.dto';
import { QueryEspaceDto } from './query-espace.dto';

const pipe = new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true });
const ECOLE = '3f2b8c1e-5d4a-4b6f-9c3d-2a1b0c9d8e7f';
/** Identifiant du type « Classe » inséré par la migration : accepté par PostgreSQL, hors RFC 4122. */
const TYPE_STANDARD = '11111111-1111-1111-1111-111111111107';

const valider = (metatype: new () => object, valeur: object, type: 'body' | 'query' = 'body') =>
  pipe.transform(valeur, { type, metatype }).then(
    () => [],
    (e: { getResponse(): { message: string[] } }) => e.getResponse().message,
  );

const formulaire = { nom: 'Club', confidentialite: 'interne', description: '', ecole_id: ECOLE, parent_id: null };

describe('Validation des espaces documentaires', () => {
  it('accepte le formulaire du portail, avec ou sans type', async () => {
    expect(await valider(CreateEspaceDto, { ...formulaire, type_id: null })).toEqual([]);
    expect(await valider(CreateEspaceDto, { ...formulaire, type_id: ECOLE })).toEqual([]);
  });

  it('accepte les types standards insérés par la migration', async () => {
    expect(await valider(CreateEspaceDto, { ...formulaire, type_id: TYPE_STANDARD })).toEqual([]);
    expect(await valider(UpdateEspaceDto, { type_id: TYPE_STANDARD })).toEqual([]);
    expect(await valider(QueryEspaceDto, { type_id: TYPE_STANDARD }, 'query')).toEqual([]);
  });

  it('refuse un identifiant mal formé', async () => {
    expect(await valider(CreateEspaceDto, { ...formulaire, type_id: 'classe' })).toHaveLength(1);
  });
});
