import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { CartEntity, CartStatus, CartItemEntity } from '../entities';
import { PutCartPayload } from 'src/order/type';

// Legacy interface for backward compatibility
export interface CartItem {
  product: {
    id: string;
    title: string;
    description: string;
    price: number;
  };
  count: number;
}

export interface Cart {
  id: string;
  user_id: string;
  created_at: number;
  updated_at: number;
  status: CartStatus;
  items: CartItem[];
}

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartEntity)
    private readonly cartRepository: Repository<CartEntity>,
    @InjectRepository(CartItemEntity)
    private readonly cartItemRepository: Repository<CartItemEntity>,
  ) {}

  private entityToCart(entity: CartEntity | null): Cart | null {
    if (!entity) return null;
    return {
      id: entity.id,
      user_id: entity.user_id,
      created_at: entity.created_at?.getTime() || Date.now(),
      updated_at: entity.updated_at?.getTime() || Date.now(),
      status: entity.status,
      items: (entity.items || []).map((item) => ({
        product: {
          id: item.product_id,
          title: '',
          description: '',
          price: 0,
        },
        count: item.count,
      })),
    };
  }

  async findByUserId(userId: string): Promise<Cart | null> {
    const cart = await this.cartRepository.findOne({
      where: { user_id: userId, status: CartStatus.OPEN },
      relations: ['items'],
    });
    return this.entityToCart(cart);
  }

  async createByUserId(userId: string): Promise<Cart> {
    const cart = this.cartRepository.create({
      user_id: userId,
      status: CartStatus.OPEN,
      items: [],
    });
    const savedCart = await this.cartRepository.save(cart);
    return this.entityToCart(savedCart)!;
  }

  async findOrCreateByUserId(userId: string): Promise<Cart> {
    let cart = await this.findByUserId(userId);
    if (cart) {
      return cart;
    }
    return this.createByUserId(userId);
  }

  async updateByUserId(userId: string, payload: PutCartPayload): Promise<Cart> {
    const cart = await this.findOrCreateByUserId(userId);

    // Find existing cart item
    const existingItem = await this.cartItemRepository.findOne({
      where: { cart_id: cart.id, product_id: payload.product.id },
    });

    if (existingItem) {
      if (payload.count === 0) {
        // Remove item
        await this.cartItemRepository.delete({
          cart_id: cart.id,
          product_id: payload.product.id,
        });
      } else {
        // Update count
        existingItem.count = payload.count;
        await this.cartItemRepository.save(existingItem);
      }
    } else if (payload.count > 0) {
      // Add new item
      const newItem = this.cartItemRepository.create({
        cart_id: cart.id,
        product_id: payload.product.id,
        count: payload.count,
      });
      await this.cartItemRepository.save(newItem);
    }

    // Fetch updated cart
    return (await this.findByUserId(userId))!;
  }

  async removeByUserId(userId: string): Promise<void> {
    const cart = await this.cartRepository.findOne({
      where: { user_id: userId, status: CartStatus.OPEN },
    });
    if (cart) {
      await this.cartItemRepository.delete({ cart_id: cart.id });
      await this.cartRepository.delete({ id: cart.id });
    }
  }

  async updateCartStatus(cartId: string, status: CartStatus): Promise<void> {
    await this.cartRepository.update({ id: cartId }, { status });
  }
}
