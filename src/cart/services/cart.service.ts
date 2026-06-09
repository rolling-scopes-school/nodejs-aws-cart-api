import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Cart, CartStatuses } from '../models';
import { PutCartPayload } from 'src/order/type';
import { CartEntity, CartItemEntity, CartStatus } from '../entities';
import { ProductCatalogService } from './product-catalog.service';

@Injectable()
export class CartService {
  constructor(
    @InjectRepository(CartEntity)
    private readonly cartRepository: Repository<CartEntity>,
    @InjectRepository(CartItemEntity)
    private readonly cartItemRepository: Repository<CartItemEntity>,
    private readonly productCatalogService: ProductCatalogService,
  ) {}

  async findByUserId(userId: string): Promise<Cart | null> {
    const cart = await this.cartRepository.findOne({
      where: { user_id: userId, status: CartStatus.OPEN },
      relations: { items: true },
    });

    if (!cart) {
      return null;
    }

    return this.mapEntityToCartModel(cart);
  }

  async createByUserId(user_id: string): Promise<Cart> {
    const userCart = await this.cartRepository.save(
      this.cartRepository.create({
        user_id,
        status: CartStatus.OPEN,
        items: [],
      }),
    );

    return this.mapEntityToCartModel(userCart);
  }

  async findOrCreateByUserId(userId: string): Promise<Cart> {
    const userCart = await this.findByUserId(userId);

    if (userCart) {
      return userCart;
    }

    return await this.createByUserId(userId);
  }

  async updateByUserId(userId: string, payload: PutCartPayload): Promise<Cart> {
    const userCart = await this.cartRepository.findOne({
      where: { user_id: userId, status: CartStatus.OPEN },
      relations: { items: true },
    });

    const cart = userCart
      ? userCart
      : await this.cartRepository.save(
          this.cartRepository.create({
            user_id: userId,
            status: CartStatus.OPEN,
            items: [],
          }),
        );

    const index = (cart.items || []).findIndex(
      ({ product_id }) => product_id === payload.product.id,
    );

    if (index === -1) {
      cart.items = cart.items || [];
      cart.items.push(
        this.cartItemRepository.create({
          cart,
          product_id: payload.product.id,
          count: payload.count,
        }),
      );
    } else if (payload.count === 0) {
      cart.items.splice(index, 1);
    } else {
      cart.items[index].count = payload.count;
    }

    const updatedCart = await this.cartRepository.save(cart);

    return this.mapEntityToCartModel(updatedCart);
  }

  async removeByUserId(userId: string): Promise<void> {
    const cart = await this.cartRepository.findOne({
      where: { user_id: userId, status: CartStatus.OPEN },
      relations: { items: true },
    });

    if (!cart) {
      return;
    }

    await this.cartRepository.remove(cart);
  }

  async markAsOrdered(cartId: string): Promise<void> {
    await this.cartRepository.update({ id: cartId }, { status: CartStatus.ORDERED });
  }

  private async mapEntityToCartModel(cart: CartEntity): Promise<Cart> {
    const productsMap = await this.productCatalogService.getProductsByIds(
      (cart.items || []).map((item) => item.product_id),
    );

    return {
      id: cart.id,
      user_id: cart.user_id,
      status:
        cart.status === CartStatus.ORDERED
          ? CartStatuses.ORDERED
          : CartStatuses.OPEN,
      created_at: cart.created_at ? cart.created_at.getTime() : Date.now(),
      updated_at: cart.updated_at ? cart.updated_at.getTime() : Date.now(),
      items: (cart.items || [])
        .filter((item) => productsMap[item.product_id])
        .map((item) => ({
          product: productsMap[item.product_id],
          count: item.count,
        })),
    };
  }
}
