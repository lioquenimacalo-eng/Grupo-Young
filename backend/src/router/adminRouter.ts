import { AdminController } from "./../controller/adminController";
import z from "zod";
import { FastifyTypeInstance } from "types/types";
import { verifyJWT } from "util/autenticar";

export async function userRouter(app: FastifyTypeInstance) {
  const controllAdmin = new AdminController();

  // Login Admin
  app.post(
    "/login",
    {
      schema: {
        description: "Login Admin",
        tags: ["ADMIN"],
        body: z.object({
          email: z.email().min(1, "Email do administrador Invalido!"),
          password: z.string().min(1, "Senha do Admin é necessária!"),
        }),
        response: {
          200: z.object({
            token: z.string(),
            message: z.boolean(),
          }),
        },
      },
    },
    async (req, res) => controllAdmin.LoginUser(req, res),
  );

  // Dashboard
  app.get(
    "/dashboard",
    {
      schema: {
        description: "DashBoard",
        tags: ["ADMIN"],
        response: {
          200: z.object({
            totalUsuario: z.number(),
            totalParoquia: z.number(),
            totalCentros: z.number(),
            totalUsuarioPromessados: z.number(),
            totalUsuarioNaoPromessados: z.number(),
          }),
        },
      },
    },
    async (req, res) => controllAdmin.dashboard(req, res),
  );


  //Alterar dados admin
  app.put(
    "/updateAdmin",
    {
      schema: {
        description: "Update",
        tags: ["ADMIN"],
        body: z.object({
          nome: z.string().min(2, "Nome inválido.").optional(),
          email: z.string().email("Email inválido.").optional(),
          contacto: z.number().min(9, "Número de contacto inválido.").optional(),
          senha: z.string().min(1, "Senha obrigatória!").optional(),
          idUser: z.coerce.number().min(1, "ID inválido."),
        }),
        response: {
          200: z.object({
            token: z.string(),
            message: z.boolean(),
          }),
        },
      },
    },
    async (req, res) => controllAdmin.updateAdmin(req, res),
  );
  
}
