import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ConfigModule } from '@nestjs/config';

import { OrderModule } from '../order/order.module';
import { CartEntity, CartItemEntity } from './entities';

import { CartController } from './cart.controller';
import { CartService, ProductCatalogService } from './services';

@Module({
  imports: [ConfigModule, OrderModule, TypeOrmModule.forFeature([CartEntity, CartItemEntity])],
  providers: [CartService, ProductCatalogService],
  controllers: [CartController],
})
export class CartModule {}
