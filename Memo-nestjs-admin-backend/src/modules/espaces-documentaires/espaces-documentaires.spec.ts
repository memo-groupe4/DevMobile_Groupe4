import { BadRequestException, ConflictException } from '@nestjs/common';
import { EventEmitter2 } from '@nestjs/event-emitter';
import { DataSource, Repository } from 'typeorm';
import { EspacesDocumentairesService } from './espaces-documentaires.service';
import { EspaceRepository } from './repositories/espace.repository';
import { TypeEspaceRepository } from './repositories/type-espace.repository';
import { Espace } from './entities/espace.entity';
import { EcoleRef } from './entities/ecole-ref.entity';
import { TypeEspace } from './entities/type-espace.entity';
import { DocumentRef } from './entities/document-ref.entity';

function preparer() {
  const espaces = {
    findById: vi.fn(async (id: string) => ({ id, ecole_id: 'ecole-a', parent_id: null, type_id: null, nom: id })),
    create: vi.fn(async (d: object) => ({ id: 'nouveau', ...d })),
    save: vi.fn(async (e: object) => e),
    getProfondeur: vi.fn().mockResolvedValue(4),
    getHauteur: vi.fn().mockResolvedValue(1),
    findDescendantsIds: vi.fn().mockResolvedValue([]),
    countSousEspaces: vi.fn().mockResolvedValue(0),
    findWithFilters: vi.fn(),
    statistiquesDe: vi.fn().mockResolvedValue(new Map()),
    getDocumentsStats: vi.fn().mockResolvedValue({ count: 0, totalTaille: 0 }),
  };
  const types = {
    findById: vi.fn(async (id: string) =>
      id === 'commun' ? { id, ecole_id: null } : id === 'type-b' ? { id, ecole_id: 'ecole-b' } : { id, ecole_id: 'ecole-a' },
    ),
    existeNom: vi.fn().mockResolvedValue(false),
    create: vi.fn(async (d: object) => ({ id: 't', icone: null, couleur: null, ecole_id: null, ...d })),
  };
  const service = new EspacesDocumentairesService(
    espaces as unknown as EspaceRepository,
    types as unknown as TypeEspaceRepository,
    new EventEmitter2(),
  );
  return { service, espaces, types };
}

describe('EspacesDocumentairesService : types', () => {
  it('refuse le type d’une autre école, à la création comme à la modification', async () => {
    const { service, espaces } = preparer();
    await expect(service.creer({ ecole_id: 'ecole-a', nom: 'X', type_id: 'type-b' })).rejects.toThrow(BadRequestException);
    await expect(service.modifier('e1', { type_id: 'type-b' })).rejects.toThrow(BadRequestException);
    expect(espaces.create).not.toHaveBeenCalled();
    expect(espaces.save).not.toHaveBeenCalled();
  });

  it('accepte un type commun ou de la même école', async () => {
    const { service, espaces } = preparer();
    await service.creer({ ecole_id: 'ecole-a', nom: 'X', type_id: 'commun' });
    await service.creer({ ecole_id: 'ecole-a', nom: 'Y', type_id: 'type-a' });
    expect(espaces.create).toHaveBeenCalledTimes(2);
  });

  it('refuse un type en double et nettoie le nom', async () => {
    const { service, types } = preparer();
    await service.creerType({ nom: '  Club ', ecole_id: 'ecole-a' });
    expect(types.create).toHaveBeenCalledWith({ nom: 'Club', ecole_id: 'ecole-a' });
    types.existeNom.mockResolvedValue(true);
    await expect(service.creerType({ nom: 'club', ecole_id: 'ecole-a' })).rejects.toThrow(ConflictException);
  });
});

describe('EspacesDocumentairesService : déplacement', () => {
  it('compte toute la branche déplacée dans la profondeur maximale', async () => {
    const { service, espaces } = preparer();
    espaces.getHauteur.mockResolvedValue(3);
    await expect(service.deplacer('e1', { nouveau_parent_id: 'p' })).rejects.toThrow(/profondeur maximale/);
    espaces.getHauteur.mockResolvedValue(2);
    await service.deplacer('e1', { nouveau_parent_id: 'p' });
    expect(espaces.save).toHaveBeenCalledTimes(1);
  });
});

describe('EspacesDocumentairesService : statistiques de la liste', () => {
  it('lit les statistiques de toute la page en une fois', async () => {
    const { service, espaces } = preparer();
    const page = Array.from({ length: 100 }, (_, i) => ({ id: `e${i}`, ecole_id: 'ecole-a' }));
    espaces.findWithFilters.mockResolvedValue([page, 100]);
    espaces.statistiquesDe.mockResolvedValue(
      new Map([['e1', { nbSousEspaces: 2, nbDocuments: 3, tailleDocuments: 50 }]]),
    );

    const { data } = await service.lister({ page: 1, limit: 100 });

    expect(espaces.statistiquesDe).toHaveBeenCalledTimes(1);
    expect(espaces.countSousEspaces).not.toHaveBeenCalled();
    expect(espaces.getDocumentsStats).not.toHaveBeenCalled();
    expect(data[1]).toMatchObject({ nb_sous_espaces: 2, nb_documents: 3, taille_documents_octets: 50 });
    expect(data[0]).toMatchObject({ nb_sous_espaces: 0, nb_documents: 0, taille_documents_octets: 0 });
  });
});

describe('EspaceRepository.save', () => {
  /** Valeur que TypeORM écrirait réellement pour une colonne (métadonnées seules, sans base). */
  async function valeurEcrite(espace: Espace, colonne: string): Promise<unknown> {
    const source = new DataSource({ type: 'postgres', entities: [Espace, EcoleRef, TypeEspace, DocumentRef] });
    await (source as unknown as { buildMetadatas(): Promise<void> }).buildMetadatas();
    return source.getMetadata(Espace).findColumnWithPropertyName(colonne)?.getEntityValue(espace);
  }

  const charger = (): Espace =>
    Object.assign(new Espace(), {
      id: 'e1',
      parent_id: 'ancien',
      parent: Object.assign(new Espace(), { id: 'ancien' }),
      type_id: 'ancien-type',
      type: Object.assign(new TypeEspace(), { id: 'ancien-type' }),
    });

  it('enregistre le nouveau parent et le nouveau type malgré les relations chargées', async () => {
    const orm = { save: vi.fn(async (e: Espace) => e) };
    const repository = new EspaceRepository(
      orm as unknown as Repository<Espace>,
      {} as unknown as Repository<DocumentRef>,
    );
    const espace = charger();
    espace.parent_id = null;
    espace.type_id = 'nouveau-type';
    expect(await valeurEcrite(espace, 'type_id')).toBe('ancien-type');

    await repository.save(espace);
    expect(await valeurEcrite(espace, 'type_id')).toBe('nouveau-type');
    expect(await valeurEcrite(espace, 'parent_id')).toBeNull();
  });
});
