import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

// For pages guests may open too: req.user is set for a valid login cookie, and is null for
// everyone else (no cookie, expired session, suspended account), who are treated as guests.
@Injectable()
export class OptionalJwtGuard extends AuthGuard('jwt') {
  handleRequest(_err: any, user: any) {
    return user || null;
  }
}
