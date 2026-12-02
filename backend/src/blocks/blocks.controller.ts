import { Body, Controller, Delete, Get, Param, ParseIntPipe, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { BlocksService } from './blocks.service';
import { BlockRangeDto, BlockStatusDto, CreateBlockDto, UpdateBlockDto } from './dto/block.dto';

@UseGuards(JwtAuthGuard)
@Controller('blocks')
export class BlocksController {
  constructor(private readonly blocks: BlocksService) {}

  @Get()
  findRange(@CurrentUser() user: AuthUser, @Query() range: BlockRangeDto) {
    return this.blocks.findRange(user.userId, range);
  }

  @Post()
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateBlockDto) {
    return this.blocks.create(user.userId, dto);
  }

  @Patch(':id')
  update(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: UpdateBlockDto) {
    return this.blocks.update(user.userId, id, dto);
  }

  @Patch(':id/status')
  setStatus(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: BlockStatusDto) {
    return this.blocks.setStatus(user.userId, id, dto);
  }

  @Delete(':id')
  remove(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.blocks.remove(user.userId, id);
  }
}
