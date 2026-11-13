import { ExtractJwt, Strategy } from 'passport-jwt';
import { PassportStrategy } from '@nestjs/passport';
import { Injectable, UnauthorizedException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Request } from 'express';
import { Model } from 'mongoose';
import { User, UserDocument } from '../users/schemas/user.schema';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(@InjectModel(User.name) private readonly userModel: Model<UserDocument>) {
    super({
      jwtFromRequest: ExtractJwt.fromExtractors([
        (request: Request) => {
          return request?.cookies?.access_token;
        },
      ]),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'super-secret-key',
    });
  }

  // ACC-15, ACC-16, ACC-12: the account is checked on every request, so suspending or
  // deactivating it ends an existing session at once instead of when the cookie expires
  async validate(payload: any) {
    const user = await this.userModel
      .findById(payload.sub)
      .select('role isSuspended isDeactivated')
      .lean()
      .exec();
    if (!user) throw new UnauthorizedException('Account not found');
    if (user.isSuspended) throw new UnauthorizedException('Account suspended');
    if (user.isDeactivated) throw new UnauthorizedException('Account deactivated');

    // The role is read from the database, so a role change also applies at once
    return { userId: payload.sub, email: payload.email, role: user.role };
  }
}