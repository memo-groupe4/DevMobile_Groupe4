import { ExpressAdapter } from '@nestjs/platform-express';
import { NestFactory } from '@nestjs/core';
import express, { type Request, type Response } from 'express';
import { AppModule } from './app.module';
import { configureApplication } from './configure-application';

const server = express();
let initialization: Promise<void> | undefined;

async function initialize(): Promise<void> {
  const app = await NestFactory.create(AppModule, new ExpressAdapter(server), {
    bufferLogs: true,
  });
  configureApplication(app);
  await app.init();
}

export default async function handler(request: Request, response: Response): Promise<void> {
  initialization ??= initialize();
  await initialization;
  server(request, response);
}
