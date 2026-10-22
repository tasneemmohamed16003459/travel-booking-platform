import { Injectable, ConflictException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(
    @InjectModel(User.name) private userModel: Model<UserDocument>,
    private jwtService: JwtService,
  ) {}

  // ACC-01: Registration
  async register(registerDto: RegisterDto) {
    const { email, password, name } = registerDto;
    
    const existingUser = await this.userModel.findOne({ email });
    if (existingUser) throw new ConflictException('Email already registered');

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(password, salt);

    const newUser = new this.userModel({ name, email, password: hashedPassword });
    await newUser.save();

    return { message: 'User registered successfully' };
  }

  // ACC-04: Login
  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.userModel.findOne({ email });
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password');
    }

    if (user.isSuspended) throw new UnauthorizedException('Account suspended');

    const isMatch = await bcrypt.compare(pass, user.password);
    if (!isMatch) throw new UnauthorizedException('Invalid email or password');

    const { password, ...result } = user.toObject();
    return result;
  }

  async login(user: any, res: any) {
    const payload = { email: user.email, sub: user._id, role: user.role };
    const token = this.jwtService.sign(payload, {
        secret: process.env.JWT_SECRET || 'super-secret-key',
    });

    // ACC-19 & ACC-06: Set httpOnly cookie with 30 min expiry (1000ms * 60s * 30m)
    res.cookie('access_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'strict',
      maxAge: 1000 * 60 * 30, 
    });

    return { message: 'Logged in successfully', user: { name: user.name, role: user.role } };
  }

  // ACC-08: Change Password
  async changePassword(userId: string, currentPass: string, newPass: string) {
    const user = await this.userModel.findById(userId);
    if (!user || !user.password) throw new UnauthorizedException('User not found');

    const isMatch = await bcrypt.compare(currentPass, user.password);
    if (!isMatch) throw new BadRequestException('Incorrect current password');

    // ptional: Add validation to ensure newPass meets the regex rules here

    const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPass, salt);
    await user.save();

    return { message: 'Password changed successfully' };
  }
}