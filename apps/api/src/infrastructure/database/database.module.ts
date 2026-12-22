import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';

@Module({
  imports: [
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        uri:
          config.get<string>('MONGODB_URI') ??
          'mongodb://localhost:27017/tutorfinder?replicaSet=rs0',
        serverSelectionTimeoutMS: 5000,
        maxPoolSize: 20,
      }),
    }),
  ],
})
export class DatabaseModule {}
