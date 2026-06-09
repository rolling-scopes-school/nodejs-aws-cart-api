import {
  Controller,
  Get,
  Delete,
  Put,
  Body,
  HttpStatus,
  HttpCode,
  BadRequestException,
  Inject,
} from '@nestjs/common';
import { Order } from '../order/models';
import { OrderService } from '../order/services/order.service';
import { calculateCartTotal } from './models-rules';
import { CartService } from './services/cart.service';
import { CreateOrderDto, PutCartPayload } from '../order/type';
import { CartItemEntity } from './entities/cart-item.entity';

@Controller('api/profile/cart')
export class CartController {
  @Inject(CartService)
  private readonly cartService: CartService;

  @Inject(OrderService)
  private readonly orderService: OrderService;

  private getTestUserId(): string {
    return 'test-user';
  }

  @Get()
  async findUserCart(): Promise<CartItemEntity[]> {
    const cart = await this.cartService.findOrCreateByUserId(
      this.getTestUserId(),
    );

    return cart.items;
  }

  @Put()
  async updateUserCart(
    @Body() body: PutCartPayload,
  ): Promise<CartItemEntity[]> {
    const cart = await this.cartService.updateByUserId(
      this.getTestUserId(),
      body,
    );

    return cart.items;
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  async clearUserCart() {
    await this.cartService.removeByUserId(this.getTestUserId());

    return {
      message: 'Cart cleared',
    };
  }

  @Put('order')
  async checkout(@Body() body: CreateOrderDto) {
    const userId = this.getTestUserId();
    const cart = await this.cartService.findByUserId(userId);

    if (!(cart && cart.items.length)) {
      throw new BadRequestException('Cart is empty');
    }

    const { id: cartId, items } = cart;
    const total = calculateCartTotal(items);

    const order = this.orderService.create({
      userId,
      cartId,
      items: items.map(({ product_id, count }) => ({
        productId: product_id,
        count,
      })),
      address: body.address,
      total,
    });

    await this.cartService.removeByUserId(userId);

    return {
      order,
    };
  }

  @Get('order')
  getOrder(): Order[] {
    return this.orderService.getAll();
  }
}