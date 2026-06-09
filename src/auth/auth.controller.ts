import {
  BadRequestException,
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Post,
  Request,
  UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { LocalAuthGuard } from './guards/local-auth.guard';
import { BasicAuthGuard } from './guards/bacis-auth.guard';
import { UsersService } from '../users/services/users.service';
import { User } from '../users/models';
import { AppRequest } from '../shared';

@Controller('api')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly usersService: UsersService,
  ) {}

  @Post('auth/register')
  @HttpCode(HttpStatus.CREATED)
  register(@Body() body: User) {
    const user = this.usersService.findOne(body.name);

    if (user) {
      throw new BadRequestException('User with such name already exists');
    }

    const createdUser = this.usersService.createOne(body);

    return {
      userId: createdUser.id,
    };
  }

  @UseGuards(LocalAuthGuard)
  @Post('auth/login')
  @HttpCode(HttpStatus.OK)
  login(@Request() req: AppRequest) {
    return this.authService.login(req.user, 'basic');
  }

  @UseGuards(BasicAuthGuard)
  @Get('profile')
  getProfile(@Request() req: AppRequest) {
    return {
      user: req.user,
    };
  }
}