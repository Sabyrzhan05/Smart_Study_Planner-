import { IsDateString, IsIn, IsInt, IsOptional } from 'class-validator';

export class CreateBlockDto {
  @IsInt()
  taskId: number;

  @IsDateString()
  start: string;

  @IsDateString()
  end: string;
}

export class UpdateBlockDto {
  @IsOptional()
  @IsDateString()
  start?: string;

  @IsOptional()
  @IsDateString()
  end?: string;

  @IsOptional()
  @IsInt()
  taskId?: number;
}

export class BlockStatusDto {
  @IsIn(['COMPLETED', 'MISSED'])
  status: 'COMPLETED' | 'MISSED';
}

export class BlockRangeDto {
  @IsOptional()
  @IsDateString()
  from?: string;

  @IsOptional()
  @IsDateString()
  to?: string;
}
