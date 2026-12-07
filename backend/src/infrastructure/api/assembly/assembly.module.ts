import { ConveneAssemblyHandler } from '@/application/assembly/convene-assembly.handler'
import { CreateAssemblyHandler } from '@/application/assembly/create-assembly.handler'
import { GetAssemblyHandler } from '@/application/assembly/get-assembly.handler'
import { SearchAssembliesHandler } from '@/application/assembly/search-assemblies.handler'
import { UpdateAssemblyHandler } from '@/application/assembly/update-assembly.handler'
import { Module } from '@nestjs/common'
import { AssemblyController } from './assembly.controller'

@Module({
  controllers: [AssemblyController],
  providers: [
    SearchAssembliesHandler,
    GetAssemblyHandler,
    CreateAssemblyHandler,
    UpdateAssemblyHandler,
    ConveneAssemblyHandler,
  ],
})
export class AssemblyModule {}
