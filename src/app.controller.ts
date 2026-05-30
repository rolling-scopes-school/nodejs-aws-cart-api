import {
  Controller,
  Get,
  Request,
  Post,
  UseGuards,
  HttpStatus,
  Body,
  HttpCode,
  UnauthorizedException,
} from '@nestjs/common';
import {
  LocalAuthGuard,
  AuthService,
  BasicAuthGuard,
} from './auth';
import { User } from './users';
import { AppRequest } from './shared';

@Controller()
export class AppController {
  constructor(private authService: AuthService) {}

  @Get(['', 'ping'])
  healthCheck() {
    return {
      statusCode: HttpStatus.OK,
      message: 'OK',
    };
  }

  @Post('api/auth/register')
  @HttpCode(HttpStatus.CREATED)
  register(@Body() body: User) {
    return this.authService.register(body);
  }

  @UseGuards(LocalAuthGuard)
  @HttpCode(200)
  @Post('api/auth/login')
  async login(@Request() req: AppRequest) {
    const token = this.authService.login(req.user as User, 'basic');

    return token;
  }

  @UseGuards(BasicAuthGuard)
  @Get('api/profile')
  async getProfile(@Request() req: AppRequest) {
    if (!req.user) {
    throw new UnauthorizedException('User profile not found');
  }
    return {
      user: req.user,
    };
  }
}
