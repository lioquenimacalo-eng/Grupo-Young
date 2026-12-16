import { FastifyInstance } from "fastify";
import { mensagemController } from "@controller/mensagemController";
import z from "zod";
import type { TextDecoderStream } from "stream/web";

const ArquivoSchema = z.object({
  idArquivo: z.number(),
  filename: z.string(),
  urlfile: z.string(),
  dataFile: z.coerce.date(),
  local: z.string(),
  tipoArqui: z.string(),
  tipoFile: z.string(),
  mensagemId: z.number().nullable(),
});

const campoMultipart = z
  .object({
    value: z.string().optional(),
  })
  .optional();

const campoMultipartCont = z
  .object({
    value: z.coerce.number().optional(),
  })
  .optional();

// Resposta padrão
const respostaPadrao = z.object({
  success: z.boolean(),
  message: z.string(),
});

// Resposta de dados
const respostaDados = z.object({
  success: z.boolean(),
  message: z.string(),
  data: z.any(),
});

export async function mensagemRouter(app: FastifyInstance) {
  const controllMensagem = new mensagemController();

  //Create Mensagem
  app.post(
    "/CreateMensagem",
    {
      schema: {
        description: "Criar parceiros",
        tags: ["Mensagem"],
        body: z.object({
          nome: campoMultipart,
          email: campoMultipart,
          contacto: campoMultipartCont,
          texto: campoMultipart,
          arquivo: z.any(),
        }),
        response: {
          201: respostaDados,
          400: respostaPadrao,
          413: respostaPadrao,
          422: z.object({
            success: z.boolean(),
            message: z.string(),
            errors: z.any().optional(),
          }),
          500: respostaPadrao,
        },
      },
    },
    async (req, res) => controllMensagem.createMensagem(req, res),
  );

  // Atualizar Mensagem
  app.put(
    "/updateMensagem",
    {
      // preHandler: verifyJWT,
      schema: {
        description: "Actualizar um centro existente",
        tags: ["Mensagem"],
        body: z.object({
          idMensagem: z.number().min(1, "Id da mensagem é necessário"),
        }),
        response: {
          200: z.object({
            message: z.string(),
          }),
        },
      },
    },
    async (req, res) => controllMensagem.updateMensagem(req, res),
  );

  // Buscar mensagem por ID
  app.get(
    "/findByID/:idMensagem",
    {
      // preHandler: verifyJWT,
      schema: {
        description: "Buscar mensagem por Id",
        tags: ["Mensagem"],
        params: z.object({
          idMensagem: z.string().min(1, "Id mensagem invalido digite um id valido"),
        }),
        response: {
          201: respostaDados,
          400: respostaPadrao,
          413: respostaPadrao,
          422: z.object({
            success: z.boolean(),
            message: z.string(),
            errors: z.any().optional(),
          }),
          500: respostaPadrao,
        },
      },
    },
    async (req, res) => controllMensagem.getMensagemById(req, res),
  );

  // Buscar todas as mensagem
  app.get(
    "/findMany",
    {
      // preHandler: verifyJWT,
      schema: {
        description: "Listar todas as mensagens",
        tags: ["Mensagem"],
        response: {
          201: respostaDados,
          400: respostaPadrao,
          413: respostaPadrao,
          422: z.object({
            success: z.boolean(),
            message: z.string(),
            errors: z.any().optional(),
          }),
          500: respostaPadrao,
        },
      },
    },
    async (req, res) => controllMensagem.getMensagemMany(req, res),
  );

  // Deletar centro
  app.delete(
    "/deleteMensagem/:idMensagem",
    {
      // preHandler: verifyJWT,
      schema: {
        description: "Deletar mensagem por Id",
        tags: ["Mensagem"],
        params: z.object({ idMensagem: z.coerce.number().min(1, "Mensagem Id invalido") }),
        response: {
          200: respostaPadrao,
          404: respostaPadrao,
          500: respostaPadrao,
        },
      },
    },
    async (req, res) => controllMensagem.deleteMensagem(req, res),
  );
}
