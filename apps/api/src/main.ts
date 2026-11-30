import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true, // DTO 에 없는 속성은 제거
      forbidNonWhitelisted: true, // 모르는 속성이 오면 400
      transform: true,
    }),
  );

  // 브라우저는 Next.js Route Handler 를 통해서만 접근하므로
  // CORS 를 열어둘 필요가 없다. (서버 → 서버 호출에는 CORS 가 적용되지 않는다)

  // Render 는 컨테이너 밖에서 요청이 들어온다. 기본값(localhost)이면 닿지 않는다
  await app.listen(process.env.PORT ?? 4000, '0.0.0.0');
}
await bootstrap();
