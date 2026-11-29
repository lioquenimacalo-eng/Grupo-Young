import z, { email } from "zod";
import { UserController } from "../controller/userController";
import { FastifyTypeInstance } from "types/types";
import { verifyJWT } from "util/autenticar";

// Schema reutilizável para os campos multipart
const campoMultipart = z.object({
  value: z.string().optional(),
}).optional();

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

export async function userRouter(app: FastifyTypeInstance) {
  const controllUser = new UserController();


// =====================================================
// 1. CRIAR CORRECTOR
// =====================================================

app.post(
  "/createUser",
  {
    schema: {
      description: "Cadastrar um novo corrector",
      tags: ["Correctores"],

      consumes: ["multipart/form-data"],

      body: z.object({
        nome: campoMultipart,
        email: campoMultipart,
        contacto: campoMultipart,
        localizacao: campoMultipart,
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
  async (req, res) => controllUser.createUser(req, res),
);

// =====================================================
// 2. ATUALIZAR CORRECTOR
// =====================================================

app.put(
  "/updateUser/:idUser",
  {
    schema: {
      description: "Atualizar dados e arquivos do corrector",
      tags: ["Correctores"],

      consumes: ["multipart/form-data"],

      params: z.object({
        idUser: z.coerce.number().min(1, "ID do corrector inválido"),
      }),

      body: z.object({
        nome: campoMultipart,
        email: campoMultipart,
        contacto: campoMultipart,
        localizacao: campoMultipart,

        // IDs dos arquivos que serão substituídos
        idArquivo: z.any().optional(),

        // Novos arquivos
        arquivo: z.any().optional(),
      }),

      response: {
        200: respostaDados,
        400: respostaPadrao,
        403: respostaPadrao,
        404: respostaPadrao,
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
  async (req, res) => controllUser.updateUser(req, res),
);

// =====================================================
// 3. BUSCAR CORRECTOR POR ID
// =====================================================

app.get(
  "/findByID/:idUser",
  {
    schema: {
      description: "Buscar corrector por ID",
      tags: ["Correctores"],

      params: z.object({
        idUser: z.coerce.number().min(1, "ID do corrector inválido"),
      }),

      response: {
        200: respostaDados,
        404: respostaPadrao,
        500: respostaPadrao,
      },
    },
  },
  async (req, res) => controllUser.getById(req, res),
);

// =====================================================
// 4. LISTAR TODOS OS CORRECTORES
// =====================================================

app.get(
  "/findMany",
  {
    schema: {
      description: "Listar todos os correctores",
      tags: ["Correctores"],

      response: {
        200: respostaDados,
        500: respostaPadrao,
      },
    },
  },
  async (req, res) => controllUser.getMany(req, res),
);

// =====================================================
// 5. ELIMINAR CORRECTOR
// =====================================================

app.delete(
  "/deleteUser/:idUser",
  {
    schema: {
      description: "Eliminar corrector por ID",
      tags: ["Correctores"],
      response: {
        200: respostaPadrao,
        404: respostaPadrao,
        500: respostaPadrao,
      },
    },
  },
  async (req, res) => controllUser.deleteUser(req, res),
);


}
