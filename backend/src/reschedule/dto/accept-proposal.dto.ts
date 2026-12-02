import { Type } from 'class-transformer';
import { IsArray, IsDateString, IsInt, IsOptional, IsString, ValidateNested } from 'class-validator';

export class ProposalBlockDto {
  @IsInt()
  taskId: number;

  @IsDateString()
  start: string;

  @IsDateString()
  end: string;

  @IsOptional()
  @IsString()
  reason?: string;
}

export class AcceptProposalDto {
  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ProposalBlockDto)
  blocks?: ProposalBlockDto[];
}
