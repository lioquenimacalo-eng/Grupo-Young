import { FastifyReply, FastifyRequest } from "fastify";
import { usersYoung } from "@repository/userRepository";
import { localArqu, TipoArqui, TipoFile, TipoStatus } from "generated/prisma/enums";
import { CreateTypeUser, ficheirosSchema, UpdateTypeUser } from "@model/dao";
import { MultipartFile } from "@fastify/multipart";
import { ZodError } from "zod";
import redis from "middleware/redis";
import { deleteFile, fileUpload, getFileUrl } from "middleware/fileUpload";
import { arquivo } from "@repository/fileRepository";

export class UserController {
  private user: usersYoung;
  private arquivos: arquivo;

  constructor() {
    this.user = new usersYoung();
    this.arquivos = new arquivo();
  }

  async createUser(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      const body = req.body as any;

      // 1. Preparar e validar os dados do imóvel
      const dados = {
        nome: body.nome?.value,
        email: body.email?.value,
        contacto: body.contacto?.value,
        localizacao: body.localizacao?.value,
      };

      const data = CreateTypeUser.parse(dados);

      // 2. Validar os ficheiros recebidos
      if (!body.arquivo) {
        return res.status(400).send({
          success: false,
          message: "Seleccione pelo menos uma imagem para o corretor.",
        });
      }

      const partes: MultipartFile[] = Array.isArray(body.arquivo) ? body.arquivo : [body.arquivo];

      if (partes.length === 0) {
        return res.status(400).send({
          success: false,
          message: "Nenhum arquivo foi recebido.",
        });
      }

      // Validar imagens e vídeos
      const ficheiros = ficheirosSchema.parse(
        partes.map((parte) => ({
          filename: parte.filename,
          mimetype: parte.mimetype,
          file: parte.file,
        })),
      );

      // 3. Criar o corretor na base de dados
      console.log("A cadastrar o corretor...");

      const result = await this.user.CreateUser(data);

      if (!result) {
        throw new Error("Não foi possível cadastrar o corrector na base de dados.");
      }

      const urls: {
        filename: string;
        tipoFile: TipoFile;
        url: string;
      }[] = [];

      // 4. Fazer upload das imagens e vídeos para o Supabase
      for (let i = 0; i < partes.length; i++) {
        const ficheiro = ficheiros[i];
        const parte = partes[i];

        // Verificar se o ficheiro excedeu o tamanho permitido
        if (parte.file.truncated) {
          return res.status(413).send({
            success: false,
            message: `O ficheiro ${ficheiro.filename} excede o tamanho máximo permitido.`,
          });
        }

        console.log(`A processar ficheiro ${i + 1}/${partes.length}...`);

        // Identificar o tipo de ficheiro
        const tipoFile = ficheiro.mimetype.startsWith("image/") ? TipoFile.Imagem : TipoFile.Video;

        // Converter ficheiro para buffer
        const buffer = await parte.toBuffer();

        if (buffer.length === 0) {
          throw new Error(`O ficheiro ${ficheiro.filename} chegou vazio.`);
        }

        // 5. Upload para o Supabase
        const uploadResult = await fileUpload(
          "Correctores",
          result.idUser,
          "Perfil",
          ficheiro.filename,
          buffer,
          ficheiro.mimetype,
        );

        if (!uploadResult?.path) {
          throw new Error(
            `Não foi possível carregar o ficheiro ${ficheiro.filename} para o Supabase.`,
          );
        }

        // 6. Registar o ficheiro na base de dados
        await this.arquivos.CreateFile({
          filename: ficheiro.filename,
          urlfile: uploadResult.path,
          dataFile: new Date(),
          local: localArqu.USER,
          tipoArqui: TipoArqui.ADMIN,
          tipoFile,
          userId: result.idUser,
        });

        // 7. Obter URL do ficheiro
        const link = await getFileUrl(uploadResult.path);

        urls.push({
          filename: ficheiro.filename,
          tipoFile,
          url: link,
        });
      }

      // 8. Actualizar o estado do upload
      const dadosActualizados = {
        ...data,
        idUser: result.idUser,
      };

      await this.user.UpdateUser(dadosActualizados);

      // 9. Consultar o imóvel criado
      const corrector = await this.user.findByIdUser(result.idUser);

      if (!corrector) {
        throw new Error("O corrector foi criado, mas não foi possível carregá-lo.");
      }

      // 10. Preparar a resposta
      const responseData = {
        idUser: corrector.idUser,
        nome: corrector.nome,
        email: corrector.email,
        contacto: corrector.contacto,
        localizacao: corrector.localizacao,
        fileUrls: urls,
      };

      // 11. Guardar na cache Redis
      try {
        await redis.set(`correctores:${result.idUser}`, JSON.stringify(responseData), "EX", 3600);

        console.log("corrector criado no cache Redis.");
      } catch (redisError) {
        console.error("Erro ao cadastrar o corrector no cache Redis:", redisError);
      }

      console.log("corrector criado com sucesso:", responseData);

      // 12. Responder ao frontend
      return res.status(201).send({
        success: true,
        message: "corrector criado com sucesso.",
        data: responseData,
      });
    } catch (error) {
      console.error("Erro no método CreateUser:", error);

      if (error instanceof ZodError) {
        return res.status(422).send({
          success: false,
          message: "Erro de validação.",
          errors: error.flatten(),
        });
      }

      return res.status(500).send({
        success: false,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async updateUser(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      const body = req.body as any;

      // =====================================================
      // 1. VALIDAR ID DO CORRECTOR
      // =====================================================

      const id = Number((req.params as any).idUser);

      if (!Number.isInteger(id) || id <= 0) {
        return res.status(400).send({
          success: false,
          message: "ID do corrector inválido.",
        });
      }

      // =====================================================
      // 2. VERIFICAR SE O CORRECTOR EXISTE
      // =====================================================

      const correctorExistente = await this.user.findByIdUser(id);

      if (!correctorExistente) {
        return res.status(404).send({
          success: false,
          message: "Corrector não encontrado.",
        });
      }

      // =====================================================
      // 3. TRATAR IDs DOS ARQUIVOS A ATUALIZAR
      // =====================================================

      let rawIdArquivo = body.idArquivo?.value ?? body.idArquivo;

      if (typeof rawIdArquivo === "string") {
        try {
          rawIdArquivo = JSON.parse(rawIdArquivo);
        } catch {
          // Mantém o valor original
        }
      }

      const idsArquivos: number[] =
        rawIdArquivo === undefined || rawIdArquivo === null || rawIdArquivo === ""
          ? []
          : (Array.isArray(rawIdArquivo) ? rawIdArquivo : [rawIdArquivo]).map((valor: unknown) => {
              if (
                (typeof valor !== "number" && typeof valor !== "string") ||
                String(valor).trim() === ""
              ) {
                return NaN;
              }

              return Number(valor);
            });

      if (idsArquivos.some((arquivoId) => !Number.isInteger(arquivoId) || arquivoId <= 0)) {
        return res.status(400).send({
          success: false,
          message: "ID do arquivo inválido.",
        });
      }

      // Evitar IDs duplicados
      const idsUnicos = [...new Set(idsArquivos)];

      // =====================================================
      // 4. VALIDAR ARQUIVOS QUE SERÃO SUBSTITUÍDOS
      // =====================================================

      const arquivosParaAtualizar: any[] = [];

      for (const idArq of idsUnicos) {
        const arquivo = await this.arquivos.getFileById(idArq);

        if (!arquivo) {
          return res.status(404).send({
            success: false,
            message: `Arquivo com ID ${idArq} não encontrado.`,
          });
        }

        // Garantir que pertence ao corrector
        if (Number(arquivo.userId) !== id) {
          return res.status(403).send({
            success: false,
            message: `O arquivo ${idArq} não pertence a este corrector.`,
          });
        }

        arquivosParaAtualizar.push(arquivo);
      }

      // =====================================================
      // 5. PREPARAR DADOS DO CORRECTOR
      // =====================================================

      const dados: any = {
        idUser: id,
        nome: body.nome?.value,
        email: body.email?.value,
        contacto: body.contacto?.value,
        localizacao: body.localizacao?.value,
      };

      // Remover campos não enviados
      Object.keys(dados).forEach((key) => {
        if (dados[key] === undefined) {
          delete dados[key];
        }
      });

      // Validar dados
      const data = UpdateTypeUser.parse(dados);

      // =====================================================
      // 6. RECEBER E PROCESSAR NOVOS ARQUIVOS
      // =====================================================

      const possuiArquivos = body.arquivo !== undefined && body.arquivo !== null;

      if (possuiArquivos) {
        const partes: MultipartFile[] = Array.isArray(body.arquivo) ? body.arquivo : [body.arquivo];

        if (partes.length === 0) {
          return res.status(400).send({
            success: false,
            message: "Nenhum arquivo foi recebido.",
          });
        }

        // Verificar correspondência dos arquivos selecionados
        if (arquivosParaAtualizar.length > partes.length) {
          return res.status(400).send({
            success: false,
            message:
              "A quantidade de arquivos selecionados para substituição não corresponde aos novos arquivos enviados.",
          });
        }

        // Validar imagens e vídeos
        const ficheiros = ficheirosSchema.parse(
          partes.map((parte) => ({
            filename: parte.filename,
            mimetype: parte.mimetype,
            file: parte.file,
          })),
        );

        // =====================================================
        // GUARDAR DADOS PARA EVENTUAL ROLLBACK
        // =====================================================

        const operacoesArquivos: {
          path: string;
          idArquivo: number;
          arquivoAntigo?: any;
        }[] = [];

        try {
          // =================================================
          // 7. PROCESSAR IMAGENS E VÍDEOS
          // =================================================

          for (let i = 0; i < partes.length; i++) {
            const ficheiro = ficheiros[i];
            const parte = partes[i];

            // Verificar limite de tamanho
            if (parte.file.truncated) {
              throw new Error(`O ficheiro ${ficheiro.filename} excede o tamanho máximo permitido.`);
            }

            // Identificar tipo de arquivo
            const tipoFile = ficheiro.mimetype.startsWith("image/")
              ? TipoFile.Imagem
              : TipoFile.Video;

            // Converter para Buffer
            const buffer = await parte.toBuffer();

            if (buffer.length === 0) {
              throw new Error(`O ficheiro ${ficheiro.filename} chegou vazio.`);
            }

            // =================================================
            // 8. UPLOAD PARA SUPABASE
            // =================================================

            const uploadResult = await fileUpload(
              "Correctores",
              id,
              "Perfil",
              ficheiro.filename,
              buffer,
              ficheiro.mimetype,
            );

            if (!uploadResult?.path) {
              throw new Error(`Não foi possível carregar ${ficheiro.filename} para o Supabase.`);
            }

            // Verificar se existe um arquivo para substituir
            const arquivoAntigo = arquivosParaAtualizar[i];

            if (arquivoAntigo) {
              // =============================================
              // 9. ATUALIZAR REGISTO EXISTENTE NO BANCO
              // =============================================

              const dadosAntigos = {
                filename: arquivoAntigo.filename,
                urlfile: arquivoAntigo.urlfile,
                dataFile: arquivoAntigo.dataFile,
                local: arquivoAntigo.local,
                tipoArqui: arquivoAntigo.tipoArqui,
                tipoFile: arquivoAntigo.tipoFile,
                IdUser: arquivoAntigo.IdUser,
              };

              try {
                // Atualizar o mesmo registo no Prisma
                await this.arquivos.updateFile({
                  idArquivo: arquivoAntigo.idArquivo,
                  filename: ficheiro.filename,
                  urlfile: uploadResult.path,
                  dataFile: new Date(),
                  local: localArqu.USER,
                  tipoArqui: TipoArqui.USER,
                  tipoFile,
                  userId: id,
                });

                // Guardar operação para eventual rollback
                operacoesArquivos.push({
                  path: uploadResult.path,
                  idArquivo: arquivoAntigo.idArquivo,
                  arquivoAntigo: dadosAntigos,
                });
              } catch (updateError) {
                // Eliminar apenas o novo arquivo do Supabase
                await deleteFile(uploadResult.path);
                throw updateError;
              }
            } else {
              // =============================================
              // 10. CRIAR NOVO REGISTO
              // =============================================

              const arquivoResultado = await this.arquivos.CreateFile({
                filename: ficheiro.filename,
                urlfile: uploadResult.path,
                dataFile: new Date(),
                local: localArqu.IMOVEL,
                tipoArqui: TipoArqui.ADMIN,
                tipoFile,
                userId: id,
              });

              // Guardar para eventual rollback
              operacoesArquivos.push({
                path: uploadResult.path,
                idArquivo: arquivoResultado.idArquivo,
              });
            }
          }

          // =================================================
          // 11. ATUALIZAR DADOS DO CORRECTOR
          // =================================================

          const result = await this.user.UpdateUser(data);

          if (!result) {
            throw new Error("Não foi possível atualizar os dados do corrector.");
          }

          // =================================================
          // 13. ELIMINAR ANTIGOS ARQUIVOS DO SUPABASE
          // =================================================

          // Os novos arquivos e os registos já foram atualizados.
          // Os antigos são eliminados apenas do Storage.

          for (const operacao of operacoesArquivos) {
            if (operacao.arquivoAntigo) {
              try {
                await deleteFile(operacao.arquivoAntigo.urlfile);
              } catch (deleteError) {
                console.error(
                  "Erro ao eliminar arquivo antigo do Supabase:",
                  operacao.arquivoAntigo.urlfile,
                  deleteError,
                );
              }
            }
          }
        } catch (uploadError) {
          // =================================================
          // 14. ROLLBACK DOS ARQUIVOS
          // =================================================

          for (const operacao of [...operacoesArquivos].reverse()) {
            try {
              if (operacao.arquivoAntigo) {
                // Restaurar registo antigo no banco
                await this.arquivos.updateFile({
                  idArquivo: operacao.idArquivo,
                  ...operacao.arquivoAntigo,
                });
              } else {
                // Arquivo novo: eliminar registo criado
                await this.arquivos.deleteFile(operacao.idArquivo);
              }

              // Eliminar novo arquivo do Supabase
              await deleteFile(operacao.path);
            } catch (rollbackError) {
              console.error("Erro ao reverter arquivo:", operacao.idArquivo, rollbackError);
            }
          }

          throw uploadError;
        }
      } else {
        // =====================================================
        // 15. ATUALIZAR APENAS OS DADOS DO CORRECTOR
        // =====================================================

        const result = await this.user.UpdateUser(data);

        if (!result) {
          return res.status(404).send({
            success: false,
            message: "Não foi possível atualizar o corrector.",
          });
        }
      }

      // =====================================================
      // 16. BUSCAR CORRECTOR ATUALIZADO
      // =====================================================

      const corrector = await this.user.findByIdUser(id);

      if (!corrector) {
        throw new Error("Corrector atualizado, mas não foi possível carregá-lo.");
      }

      // =====================================================
      // 17. GERAR URLS DOS ARQUIVOS
      // =====================================================

      const arquivos = await Promise.all(
        corrector.arquivos.map(async (arquivo: any) => {
          const link = await getFileUrl(arquivo.urlfile);

          return {
            idArquivo: arquivo.idArquivo,
            filename: arquivo.filename,
            tipoFile: arquivo.tipoFile,
            urlfile: link,
          };
        }),
      );

      // =====================================================
      // 18. PREPARAR RESPONSE
      // =====================================================

      const responseData = {
        idUser: corrector.idUser,
        nome: corrector.nome,
        email: corrector.email,
        contacto: corrector.contacto,
        localizacao: corrector.localizacao,
        arquivos,
      };

      // =====================================================
      // 19. ATUALIZAR REDIS
      // =====================================================

      try {
        await redis.set(`correctores:${id}`, JSON.stringify(responseData), "EX", 3600);

        console.log("Cache Redis atualizado.");
      } catch (redisError) {
        console.error("Erro ao atualizar cache Redis:", redisError);
      }

      // =====================================================
      // 20. RESPOSTA
      // =====================================================

      console.log("Resposta do corrector atualizado:", responseData);

      return res.status(200).send({
        success: true,
        message: "Corrector atualizado com sucesso.",
        data: responseData,
      });
    } catch (error) {
      console.error("Erro ao atualizar corrector:", error);

      if (error instanceof ZodError) {
        return res.status(422).send({
          success: false,
          message: "Erro de validação.",
          errors: error.flatten(),
        });
      }

      return res.status(500).send({
        success: false,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async deleteUser(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    const id = Number((req.params as any).idUser);

    try {
      const result = await this.user.findByIdUser(Number(id));

      if (!result) {
        return res.status(404).send({
          success: false,
          message: "Corrector não encontrado.",
        });
      }

      // Eliminar os arquivos do Supabase
      await Promise.all(
        result.arquivos.map(async (arquivo) => {
          await deleteFile(arquivo.urlfile);
        }),
      );

      // Eliminar a Imoveis e os registros dos arquivos no banco
      const result1 = await this.user.deleteUser(Number(id));

      if (!result1) {
        return res.status(404).send({
          success: false,
          message: "Corretore não encontrados.",
        });
      }

      return res.status(200).send({
        success: true,
        message: "Corrector eliminado com sucesso.",
      });
    } catch (error) {
      return res.status(500).send("Internal server Error !" + error);
    }
  }

  async getById(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      // 1. Validar ID
      const idUser = Number((req.params as any).idUser);

      if (!Number.isInteger(idUser) || idUser <= 0) {
        return res.status(400).send({
          success: false,
          message: "ID do corrector inválido.",
        });
      }

      // 2. Buscar corrector
      const result = await this.user.findByIdUser(idUser);

      if (!result) {
        return res.status(404).send({
          success: false,
          message: "Corrector não encontrado.",
        });
      }

      // 3. Gerar URLs dos arquivos
      const arquivos = await Promise.all(
        result.arquivos.map(async (arquivo) => {
          const link = await getFileUrl(arquivo.urlfile);

          return {
            ...arquivo,
            urlfile: link,
          };
        }),
      );

      // 4. Preparar resultado
      const resultado = {
        ...result,
        arquivos,
      };

      // 5. Responder
      return res.status(200).send({
        success: true,
        message: "Corrector encontrado com sucesso.",
        data: resultado,
      });
    } catch (error) {
      console.error("Erro ao buscar corrector:", error);

      return res.status(500).send({
        success: false,
        message: error instanceof Error ? error.message : "Erro interno do servidor.",
      });
    }
  }

  async getMany(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      const result = await this.user.findManyUsers();
      let resultado;

      if (result) {
        resultado = await Promise.all(
          result.map(async (data) => {
            const arquivos = await Promise.all(
              data.arquivos.map(async (arquivo) => {
                const link = await getFileUrl(arquivo.urlfile);

                return {
                  ...arquivo,
                  urlfile: link,
                };
              }),
            );

            return {
              ...data,
              arquivos,
            };
          }),
        );
      }


      return res.status(200).send({
        success: true,
        message: "corrector encontrados com sucesso.",
        data: resultado,
      });
    } catch (error) {
      return res.status(500).send("Internal server Error !" + error);
    }
  }
 
}
