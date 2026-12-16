import { ContextMiddleware } from '@/shared/middleware/context.middleware'
import { GlobalExceptionFilter } from '@/shared/middleware/global-exception.filter'
import { JwtAuthGuard } from '@/shared/middleware/jwt-auth.guard'
import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common'
import { APP_FILTER, APP_GUARD } from '@nestjs/core'
import { AssemblyModule } from './assembly/assembly.module'
import { CondominiumModule } from './condominium/condominium.module'
import { PermissionModule } from './permission/permission.module'
import { RepoModule } from './repo.module'
import { RoleModule } from './role/role.module'
import { SettingModule } from './setting/setting.module'
import { UnitModule } from './unit/unit.module'
import { UploadModule } from './upload/upload.module'
import { UserModule } from './user/user.module'
import { UtilModule } from './util.module'

@Module({
  imports: [
    RepoModule,
    UtilModule,
    UserModule,
    RoleModule,
    PermissionModule,
    CondominiumModule,
    UnitModule,
    UploadModule,
    AssemblyModule,
    SettingModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: JwtAuthGuard,
    },
    {
      provide: APP_FILTER,
      useClass: GlobalExceptionFilter,
    },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(ContextMiddleware).forRoutes('*')
  }
}
