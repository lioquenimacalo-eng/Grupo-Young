import { FastifyReply, FastifyRequest } from "fastify";
import { UpdateTypeMensagem, CreateTypeMensagem, ficheirosSchema } from "@model/dao";
import { Mensagem } from "@repository/mensagemRepository";
import type { MultipartFile } from "@fastify/multipart";
import { localArqu, TipoArqui, TipoFile } from "generated/prisma/enums";
import { deleteFile, fileUpload, getFileUrl } from "middleware/fileUpload";
import { ZodError } from "zod";
import { arquivo } from "@repository/fileRepository";

export class mensagemController {
  private Mensagens: Mensagem;
  private arquivos: arquivo;

  constructor() {
    this.Mensagens = new Mensagem();
    this.arquivos = new arquivo();
  }

  async createMensagem(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      const body = req.body as any;

      // 1. Preparar os dados da mensagem
      const dados = {
        nome: body.nome?.value,
        email: body.email?.value,
        contacto: body.contacto?.value,
        texto: body.texto?.value,
      };

      const data = CreateTypeMensagem.parse(dados);

      // 2. Validar os ficheiros recebidos
      if (!body.arquivo) {
        return res.status(400).send({
          success: false,
          message: "Seleccione pelo menos um ficheiro para a mensagem.",
        });
      }

      const partes: MultipartFile[] = Array.isArray(body.arquivo) ? body.arquivo : [body.arquivo];

      if (partes.length === 0) {
        return res.status(400).send({
          success: false,
          message: "Nenhum ficheiro foi recebido.",
        });
      }

      // 3. Validar imagens e vídeos
      const ficheiros = ficheirosSchema.parse(
        partes.map((parte) => ({
          filename: parte.filename,
          mimetype: parte.mimetype,
          file: parte.file,
        })),
      );

      // 4. Criar a mensagem na base de dados
      console.log("A cadastrar a mensagem...");

      const result = await this.Mensagens.CreateMensages(data);

      if (!result) {
        throw new Error("Não foi possível cadastrar a mensagem na base de dados.");
      }

      const urls: {
        filename: string;
        tipoFile: TipoFile;
        url: string;
      }[] = [];

      // 5. Fazer upload dos ficheiros para o Supabase
      for (let i = 0; i < partes.length; i++) {
        const ficheiro = ficheiros[i];
        const parte = partes[i];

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

        // 6. Upload para o Supabase
        const uploadResult = await fileUpload(
          "Mensagens",
          result.idMensagem,
          "Anexos",
          ficheiro.filename,
          buffer,
          ficheiro.mimetype,
        );

        if (!uploadResult?.path) {
          throw new Error(
            `Não foi possível carregar o ficheiro ${ficheiro.filename} para o Supabase.`,
          );
        }

        // 7. Registar o ficheiro na base de dados
        await this.arquivos.CreateFile({
          filename: ficheiro.filename,
          urlfile: uploadResult.path,
          dataFile: new Date(),
          local: localArqu.MESSAGEM,
          tipoArqui: TipoArqui.USER,
          tipoFile,
          mensagemId: result.idMensagem,
        });

        // 8. Obter URL do ficheiro
        const link = await getFileUrl(uploadResult.path);

        urls.push({
          filename: ficheiro.filename,
          tipoFile,
          url: link,
        });
      }

      // 9. Consultar a mensagem criada
      const mensagem = await this.Mensagens.findByIdMensages(result.idMensagem);

      if (!mensagem) {
        throw new Error("A mensagem foi criada, mas não foi possível carregá-la.");
      }

      // 10. Preparar a resposta
      const responseData = {
        ...mensagem,
        fileUrls: urls,
      };

      console.log("Mensagem criada com sucesso:", responseData);

      // 11. Responder ao frontend
      return res.status(201).send({
        success: true,
        message: "Mensagem enviada com sucesso.",
        data: responseData,
      });
    } catch (error) {
      console.error("Erro no método CreateMensagem:", error);

      // 12. Tratar erros do Zod
      if (error instanceof ZodError) {
        return res.status(422).send({
          success: false,
          message: "Erro de validação.",
          errors: error.flatten(),
        });
      }

      // 13. Tratar erros internos
      return res.status(500).send({
        success: false,
        message: error instanceof Error ? error.message : String(error),
      });
    }
  }

  async updateMensagem(req: FastifyRequest, res: FastifyReply) {
    const data = UpdateTypeMensagem.parse(req.body);

    try {
      const result = await this.Mensagens.UpdateMensages(data);
 
      if (result === null) {
        return res.status(400).send("Failure to update mensagen if not exists!");
      }

      return res.status(201).send(result);
    } catch (error) {
      return res.status(500).send("Internal error server!" + error);
    }
  }

  async deleteMensagem(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      // 1. Validar ID
      const idMensagem = Number((req.params as any).idMensagem);

      if (!Number.isInteger(idMensagem) || idMensagem <= 0) {
        return res.status(400).send({
          success: false,
          message: "ID da mensagem inválido.",
        });
      }

      // 2. Buscar mensagem
      const result = await this.Mensagens.findByIdMensages(idMensagem);

      if (!result) {
        return res.status(404).send({
          success: false,
          message: "Mensagem não encontrada.",
        });
      }

      // 3. Eliminar arquivos do Supabase
      await Promise.all(
        result.arquivos.map(async (arquivo) => {
          await deleteFile(arquivo.urlfile);
        }),
      );

      // 4. Eliminar mensagem e registros dos arquivos no banco
      const result1 = await this.Mensagens.deleteMensages(idMensagem);

      if (!result1) {
        return res.status(404).send({
          success: false,
          message: "Mensagem não encontrada.",
        });
      }

      // 5. Responder
      return res.status(200).send({
        success: true,
        message: "Mensagem eliminada com sucesso.",
      });
    } catch (error) {
      console.error("Erro ao eliminar mensagem:", error);

      return res.status(500).send({
        success: false,
        message: error instanceof Error ? error.message : "Erro interno do servidor.",
      });
    }
  }

  async getMensagemById(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      // 1. Validar ID
      const idMensagem = Number((req.params as any).idMensagem);

      if (!Number.isInteger(idMensagem) || idMensagem <= 0) {
        return res.status(400).send({
          success: false,
          message: "ID da mensagem inválido.",
        });
      }

      // 2. Buscar mensagem
      const result = await this.Mensagens.findByIdMensages(idMensagem);

      if (!result) {
        return res.status(404).send({
          success: false,
          message: "Mensagem não encontrada.",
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
        message: "Mensagem encontrada com sucesso.",
        data: resultado,
      });
    } catch (error) {
      console.error("Erro ao buscar mensagem:", error);

      return res.status(500).send({
        success: false,
        message: error instanceof Error ? error.message : "Erro interno do servidor.",
      });
    }
  }

  async getMensagemMany(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      // 1. Buscar todas as mensagens
      const result = await this.Mensagens.findManyMensages();

      // 2. Gerar URLs dos arquivos
      const resultado = await Promise.all(
        (result || []).map(async (data) => {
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

      // 3. Responder
      return res.status(200).send({
        success: true,
        message: "Mensagens encontradas com sucesso.",
        data: resultado,
      });
    } catch (error) {
      console.error("Erro ao buscar mensagens:", error);

      return res.status(500).send({
        success: false,
        message: error instanceof Error ? error.message : "Erro interno do servidor.",
      });
    }
  }
  
}
