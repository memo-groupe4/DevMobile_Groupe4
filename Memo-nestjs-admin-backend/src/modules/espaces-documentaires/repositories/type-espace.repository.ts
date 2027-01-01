import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TypeEspace } from '../entities/type-espace.entity';
import { CreateTypeEspaceDto } from '../dto/type-espace.dto';

@Injectable()
export class TypeEspaceRepository {
  constructor(
    @InjectRepository(TypeEspace)
    private readonly repo: Repository<TypeEspace>,
  ) {}

  /** Types communs, et types des écoles demandées (`ecoleIds` null = toutes les écoles). */
  async findAll(ecoleId?: string, ecoleIds: string[] | null = null): Promise<TypeEspace[]> {
    const qb = this.repo.createQueryBuilder('type');
    if (ecoleId) {
      qb.andWhere('(type.ecole_id IS NULL OR type.ecole_id = :ecoleId)', { ecoleId });
    }
    if (ecoleIds) {
      qb.andWhere('(type.ecole_id IS NULL OR type.ecole_id = ANY(:ecoleIds))', { ecoleIds });
    }
    return qb.orderBy('type.nom', 'ASC').getMany();
  }

  async findById(id: string): Promise<TypeEspace | null> {
    return this.repo.findOne({ where: { id } });
  }

  /** Un type de ce nom est-il déjà proposé à cette école (type commun ou type de l'école) ? */
  async existeNom(nom: string, ecoleId: string | null): Promise<boolean> {
    const qb = this.repo.createQueryBuilder('type').where('LOWER(type.nom) = LOWER(:nom)', { nom });
    if (ecoleId) {
      qb.andWhere('(type.ecole_id IS NULL OR type.ecole_id = :ecoleId)', { ecoleId });
    } else {
      qb.andWhere('type.ecole_id IS NULL');
    }
    return (await qb.getCount()) > 0;
  }

  async create(dto: CreateTypeEspaceDto): Promise<TypeEspace> {
    const type = this.repo.create(dto);
    return this.repo.save(type);
  }

  async delete(id: string): Promise<void> {
    await this.repo.delete(id);
  }
}

