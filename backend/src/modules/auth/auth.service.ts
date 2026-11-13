import { Injectable, ConflictException, UnauthorizedException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';
import { RegisterDto } from './dto/register.dto';
import * as bcrypt from 'bcrypt';
import { JwtService } from '@nestjs/jwt';

// ACC-05
const MAX_FAILED_LOGINS = 5;
const LOCKOUT_MINUTES = 15;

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
  // ACC-05: 5 failed logins in a row lock the account for 15 minutes
  async validateUser(email: string, pass: string): Promise<any> {
    const user = await this.userModel.findOne({ email });
    if (!user || !user.password) {
      throw new UnauthorizedException('Invalid email or password');
    }

    // ACC-05: still locked from earlier failed attempts
    if (user.lockUntil && user.lockUntil > new Date()) {
      const minutesLeft = Math.ceil((user.lockUntil.getTime() - Date.now()) / 60000);
      throw new UnauthorizedException(
        `Account locked after too many failed login attempts. Try again in ${minutesLeft} minute(s).`,
      );
    }

    const isMatch = await bcrypt.compare(pass, user.password);
    if (!isMatch) {
      // $inc is atomic, so two wrong attempts at the same time are both counted
      const updated = await this.userModel.findByIdAndUpdate(
        user._id,
        { $inc: { failedLoginAttempts: 1 } },
        { new: true },
      );
      if (updated && updated.failedLoginAttempts >= MAX_FAILED_LOGINS) {
        await this.userModel.updateOne(
          { _id: user._id },
          { $set: { lockUntil: new Date(Date.now() + LOCKOUT_MINUTES * 60000), failedLoginAttempts: 0 } },
        );
        throw new UnauthorizedException(
          `Too many failed login attempts. Account locked for ${LOCKOUT_MINUTES} minutes.`,
        );
      }
      throw new UnauthorizedException('Invalid email or password');
    }

    // Checked after the password, so the account status is only revealed to its owner
    if (user.isSuspended) throw new UnauthorizedException('Account suspended');
    if (user.isDeactivated) throw new UnauthorizedException('Account deactivated');

    // ACC-05: a successful login resets the counter
    if (user.failedLoginAttempts > 0 || user.lockUntil) {
      await this.userModel.updateOne(
        { _id: user._id },
        { $set: { failedLoginAttempts: 0, lockUntil: null } },
      );
    }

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
    // ACC-13, ACC-07a: tells the frontend to send the user to the change-password page
    return {
      message: 'Logged in successfully',
      user: { name: user.name, role: user.role, mustChangePassword: !!user.mustChangePassword },
    };
  }

  // ACC-08: Change Password
  async changePassword(userId: string, currentPass: string, newPass: string) {
    const user = await this.userModel.findById(userId);
    if (!user || !user.password) throw new UnauthorizedException('User not found');

    const isMatch = await bcrypt.compare(currentPass, user.password);
    if (!isMatch) throw new BadRequestException('Incorrect current password');

        // newPass is validated by ChangePasswordDto (ACC-01 password rules)

       const salt = await bcrypt.genSalt(10);
    user.password = await bcrypt.hash(newPass, salt);
    // ACC-13, ACC-07a: the temporary password has now been replaced
    user.mustChangePassword = false;
    await user.save();

    return { message: 'Password changed successfully' };
  }
}