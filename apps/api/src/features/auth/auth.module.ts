import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AuthService } from './auth.service';
import { AuthController } from './auth.controller';
import { JwtStrategy } from './jwt.strategy';
import { ENV } from '../../config/env';
import { UsersModule } from '../users/users.module';
import { GoogleModule } from '../google/google.module';

@Module({
  imports: [
    PassportModule.register({ defaultStrategy: 'jwt' }),
    JwtModule.register({
      secret: ENV.JWT_SECRET,
      // Renewed by POST /auth/refresh, so only 30 days of disuse signs a user out.
      signOptions: { expiresIn: '7d' },
    }),
    UsersModule,
    GoogleModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService, JwtStrategy, PassportModule],
})
export class AuthModule {}
