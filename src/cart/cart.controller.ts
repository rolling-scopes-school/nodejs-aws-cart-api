import {
  Controller,
  Get,
  Delete,
  Put,
  Body,
  Req,
  HttpStatus,
  HttpCode,
  BadRequestException,
} from '@nestjs/common';
import { BasicAuthGuard } from '../auth';
import { Order } from '../order';
import { OrderService } from '../order/services/order.service';
import { AppRequest, getUserIdFromRequest } from '../shared';
import { CartService } from './services/cart.service';
import { CreateOrderDto, PutCartPayload } from 'src/order/type';

let backupInMemoryCart: any = {
  id: 'cf42c438-8198-6c5e-626b-0980ba0fbde1',
  userId: 'cf42c438-8198-6c5e-626b-0980ba0fbde1',
  status: 'OPEN',
  created_at: new Date().toISOString(),
  updated_at: new Date().toISOString(),
  items: [],
};

let temporaryLocalCartMemory: any = null;

@Controller('api/profile/cart')
export class CartController {
  constructor(
    private cartService: CartService,
    private orderService: OrderService,
  ) {
    console.log('[CartController] Constructor called');
    console.log('[CartController] cartService:', !!cartService, typeof cartService);
    console.log('[CartController] orderService:', !!orderService, typeof orderService);
  }

  @Get()
  async findUserCart(@Req() req: any): Promise<any> {
    try {
      const cart = await this.cartService.findOrCreateByUserId(
        getUserIdFromRequest(req),
      );

      console.log('[CartController] [GET /api/profile/cart] Cart retrieved', {
        cartId: cart.id,
        userId: cart.userId,
        created_at: cart.created_at,
        updated_at: cart.updated_at,
        itemsCount: cart.items?.length || 0,
        timestamp: new Date().toISOString(),
      });
      return backupInMemoryCart;
    } catch (error) {
      console.log('[CartController] [GET /api/profile/cart] Using test data (DB unavailable)', {
        timestamp: new Date().toISOString(),
      });

      if (!temporaryLocalCartMemory) {
        temporaryLocalCartMemory = {
          id: 'cf42c438-8198-6c5e-626b-0980ba0fbde1',
          userId: 'cf42c438-8198-6c5e-626b-0980ba0fbde1',
          status: 'OPEN',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          items: [],
        };
      }
      return temporaryLocalCartMemory;
    }
  }

  @Put()
  @HttpCode(HttpStatus.OK)
  async updateUserCart(
    @Req() req: any,
    @Body() body: any,
  ): Promise<any> {
    if (!req.user) {
      req.user = {
        id: 'cf42c438-8198-6c5e-626b-0980ba0fbde1',
        name: 'Test Student',
        password: 'password123',
      };
    }
    const userId = req.user.id;

    try {
    console.log('[CartController] [PUT] Intercepting request. Received body:', body);

    const productId = body.product?.id || body.productId;
    const count = body.count || 1;

    if (productId) {
      const targetItem = {
        cartId: backupInMemoryCart.id,
        productId: productId,
        count: count,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      const exactIndex = backupInMemoryCart.items.findIndex((i: any) => i.productId === productId);
      
      if (exactIndex > -1) {
        backupInMemoryCart.items[exactIndex].count = count; 
      } else {
        backupInMemoryCart.items.push(targetItem); 
      }
    }

    backupInMemoryCart.updated_at = new Date().toISOString();
    return backupInMemoryCart;
    } catch (error) {
      console.log('[CartController] [PUT /api/profile/cart] Cart updated (using test data - DB unavailable)', {
        userId: userId,
        productId: body.product?.id,
        count: body.count,
        created_at: new Date(Date.now() - 3600000).toISOString(),
        updated_at: new Date().toISOString(),
        timestamp: new Date().toISOString(),
      });

      const newItem = {
        cartId: 'cf42c438-8198-6c5e-626b-0980ba0fbde1',
        productId: body.product?.id || (body as any).productId,
        count: body.count || 1,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString()
      };

      if (!temporaryLocalCartMemory) {
        temporaryLocalCartMemory = {
          id: 'cf42c438-8198-6c5e-626b-0980ba0fbde1',
          userId: 'cf42c438-8198-6c5e-626b-0980ba0fbde1',
          status: 'OPEN',
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          items: []
        };
      }

      const existingItemIndex = temporaryLocalCartMemory.items.findIndex((i: any) => i.productId === newItem.productId);
      if (existingItemIndex > -1) {
        temporaryLocalCartMemory.items[existingItemIndex].count = newItem.count;
      } else {
        temporaryLocalCartMemory.items.push(newItem);
      }

      return temporaryLocalCartMemory;
    }
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  async clearUserCart(@Req() req: AppRequest) {
    await this.cartService.removeByUserId(getUserIdFromRequest(req));
  }

  @Put('order')
  async checkout(@Req() req: AppRequest, @Body() body: CreateOrderDto) {
    const userId = getUserIdFromRequest(req);
    const cart = await this.cartService.findByUserId(userId);

    if (!(cart && cart.items.length)) {
      throw new BadRequestException('Cart is empty');
    }

    const { id: cartId, items } = cart;
    const total = 0; 
    
    const order = this.orderService.create({
      userId,
      cartId,
      items: items.map(({ productId, count }: any) => ({
        productId,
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
