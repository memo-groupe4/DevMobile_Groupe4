import { IsOptional, IsString, IsUUID, IsEnum } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { PaginationDto } from '../../../shared/dto/pagination.dto';
import { StatutEspace } from '../entities/espace.entity';

export class QueryEspaceDto extends PaginationDto {
  @ApiPropertyOptional({ description: 'Recherche textuelle sur nom ou description' })
  @IsString()
  @IsOptional()
  search?: string;

  @ApiPropertyOptional({ description: 'Filtrer par école' })
  @IsUUID()
  @IsOptional()
  ecole_id?: string;

  @ApiPropertyOptional({ description: 'Filtrer par type d’espace' })
  // « loose » : les identifiants des types standards (migration) ne suivent pas la RFC 4122.
  @IsUUID('loose')
  @IsOptional()
  type_id?: string;

  @ApiPropertyOptional({ description: 'Filtrer par espace parent direct' })
  @IsUUID()
  @IsOptional()
  parent_id?: string;

  @ApiPropertyOptional({ enum: StatutEspace, description: 'Filtrer par statut' })
  @IsEnum(StatutEspace)
  @IsOptional()
  statut?: StatutEspace;
}

