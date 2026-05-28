import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Product } from '../models';

@Injectable()
export class ProductCatalogService {
  constructor(private readonly configService: ConfigService) {}

  async getProductsByIds(productIds: string[]): Promise<Record<string, Product>> {
    const uniqueIds = [...new Set(productIds)].filter(Boolean);
    if (!uniqueIds.length) {
      return {};
    }

    const productServiceUrl = this.configService.get<string>('PRODUCT_SERVICE_URL', '');
    if (!productServiceUrl) {
      return {};
    }

    const products = await Promise.all(uniqueIds.map((id) => this.fetchProduct(productServiceUrl, id)));

    return products.reduce((acc, product) => {
      if (product) {
        acc[product.id] = product;
      }
      return acc;
    }, {} as Record<string, Product>);
  }

  private async fetchProduct(baseUrl: string, productId: string): Promise<Product | null> {
    const sanitizedBase = baseUrl.replace(/\/$/, '');
    const url = `${sanitizedBase}/products/${productId}`;

    try {
      const response = await fetch(url);
      if (!response.ok) {
        return null;
      }

      const product = (await response.json()) as Product;
      if (!product || !product.id) {
        return null;
      }

      return product;
    } catch {
      return null;
    }
  }
}
