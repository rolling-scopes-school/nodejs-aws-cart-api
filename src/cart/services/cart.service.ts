import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartEntity, CartStatus, CartItemEntity } from '../entities';
import { Cart, CartStatuses } from '../models';
import { PutCartPayload } from 'src/order/type';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartEntity)
    private cartRepository: Repository<CartEntity>,
    @InjectRepository(CartItemEntity)
    private cartItemRepository: Repository<CartItemEntity>,
  ) {}

  async findByUserId(userId: string): Promise<Cart | null> {
    const cartEntity = await this.cartRepository.findOne({
      where: { user_id: userId, status: CartStatus.OPEN },
      relations: ['items'],
    });

    if (!cartEntity) {
      return null;
    }

    return this.mapEntityToModel(cartEntity);
  }

  async createByUserId(user_id: string): Promise<Cart> {
    const cartEntity = this.cartRepository.create({
      user_id,
      status: CartStatus.OPEN,
      items: [],
    });

    const savedCart = await this.cartRepository.save(cartEntity);
    return this.mapEntityToModel(savedCart);
  }

  async findOrCreateByUserId(userId: string): Promise<Cart> {
    const userCart = await this.findByUserId(userId);

    if (userCart) {
      return userCart;
    }

    return this.createByUserId(userId);
  }

  async updateByUserId(userId: string, payload: PutCartPayload): Promise<Cart> {
    const userCart = await this.findOrCreateByUserId(userId);

    // Find existing cart entity
    const cartEntity = await this.cartRepository.findOne({
      where: { id: userCart.id },
      relations: ['items'],
    });

    if (!cartEntity) {
      throw new Error('Cart not found');
    }

    // Find existing cart item
    const existingItemIndex = cartEntity.items.findIndex(
      (item) => item.product_id === payload.product.id,
    );

    if (existingItemIndex === -1 && payload.count > 0) {
      // Add new item
      const newItem = this.cartItemRepository.create({
        cart_id: cartEntity.id,
        product_id: payload.product.id,
        count: payload.count,
        product_details: {
          title: payload.product.title,
          description: payload.product.description,
          price: payload.product.price,
        },
      });
      await this.cartItemRepository.save(newItem);
      cartEntity.items.push(newItem);
    } else if (existingItemIndex !== -1) {
      const existingItem = cartEntity.items[existingItemIndex];

      if (payload.count === 0) {
        // Remove item
        await this.cartItemRepository.remove(existingItem);
        cartEntity.items.splice(existingItemIndex, 1);
      } else {
        // Update item
        existingItem.count = payload.count;
        existingItem.product_details = {
          title: payload.product.title,
          description: payload.product.description,
          price: payload.product.price,
        };
        await this.cartItemRepository.save(existingItem);
      }
    }

    cartEntity.updated_at = new Date();
    await this.cartRepository.save(cartEntity);

    return this.mapEntityToModel(cartEntity);
  }

  async removeByUserId(userId: string): Promise<void> {
    const cartEntity = await this.cartRepository.findOne({
      where: { user_id: userId, status: CartStatus.OPEN },
    });

    if (cartEntity) {
      cartEntity.status = CartStatus.ORDERED;
      await this.cartRepository.save(cartEntity);
    }
  }

  private mapEntityToModel(entity: CartEntity): Cart {
    return {
      id: entity.id,
      user_id: entity.user_id,
      created_at: entity.created_at.getTime(),
      updated_at: entity.updated_at.getTime(),
      status: entity.status === CartStatus.OPEN ? CartStatuses.OPEN : CartStatuses.STATUS,
      items: entity.items.map((item) => ({
        product: {
          id: item.product_id,
          title: item.product_details?.title || '',
          description: item.product_details?.description || '',
          price: item.product_details?.price || 0,
        },
        count: item.count,
      })),
    };
  }
}
