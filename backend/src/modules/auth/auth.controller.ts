import { Controller, Post, Body, Res, UseGuards, Req, Patch, Get } from '@nestjs/common';
import { AuthService } from './auth.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import { ApiTags, ApiOperation, ApiBearerAuth } from '@nestjs/swagger';
import { AuthGuard } from '@nestjs/passport';

@ApiTags('Auth')
@Controller('api/auth')
export class AuthController {
  constructor(private readonly authService: AuthService) {}

  @Post('register')
  @ApiOperation({ summary: 'Register a new user (ACC-01)' })
  register(@Body() registerDto: RegisterDto) {
    return this.authService.register(registerDto);
  }

  @Post('login')
  @ApiOperation({ summary: 'Login and receive httpOnly cookie (ACC-04, ACC-19)' })
  async login(@Body() loginDto: LoginDto, @Res({ passthrough: true }) res: any) {
    const user = await this.authService.validateUser(loginDto.email, loginDto.password);
    return this.authService.login(user, res);
  }

  @Post('logout')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Logout and clear cookie (ACC-06)' })
  logout(@Res({ passthrough: true }) res: any) {
    res.clearCookie('access_token');
    return { message: 'Logged out successfully' };
  }

  @Patch('change-password')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Change password (ACC-08)' })
    async changePassword(@Req() req: any, @Body() body: ChangePasswordDto)  {
    return this.authService.changePassword(req.user.userId, body.currentPassword, body.newPassword);
  }

  @Get('me')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Get current logged-in user (ACC-11)' })
  getMe(@Req() req: any) {
    // req.user is populated by your JwtStrategy
    return { user: req.user };
  }
}
