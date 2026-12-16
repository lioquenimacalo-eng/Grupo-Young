import { FastifyInstance } from "fastify";
import { leadsController } from "@controller/leadsController";
import { z } from "zod";

// ==========================================
// SCHEMAS
// ==========================================

const ArquivoSchema = z.object({
  idArquivo: z.number(),
  filename: z.string(),
  urlfile: z.string(),
  dataFile: z.coerce.date(),
  local: z.string(),
  tipoArqui: z.string(),
  tipoFile: z.string(),
  userId: z.number().nullable(),
  mensagemId: z.number().nullable(),
  imovelId: z.number().nullable(),
});

const ImovelSchema = z.object({
  titulo: z.string(),
  preco: z.number(),
  arquivos: z.array(ArquivoSchema),
});

const LeadSchema = z.object({
  nome: z.string(),
  email: z.string().email(),
  contacto: z.number(),
});

const InteresseSchema = z.object({
  idInteresse: z.number(),
  leadId: z.number(),
  imovelId: z.number(),
  observacoes: z.string(),
  dataInteresse: z.coerce.date(),
  imovel: ImovelSchema,
  lead: LeadSchema,
});

const CreateInteresseResponse = z.object({
  idInteresse: z.number(),
  leadId: z.number(),
  imovelId: z.number(),
  observacoes: z.string(),
  dataInteresse: z.string(),
});

export async function leadesRouter(app: FastifyInstance) {
  const controllerLeads = new leadsController();

  // ==========================================
  // CADASTRAR LEAD
  // ==========================================

  app.post(
    "/createLead",
    {
      schema: {
        description: "Cadastrar um Lead e associá-lo a um imóvel",
        tags: ["Leads"],
        body: z.object({
          nome: z.string().min(1, "O nome do Lead é obrigatório"),
          email: z.string().email("Email inválido"),
          contacto: z.coerce.number().min(1, "O contacto é obrigatório"),
          imovelId: z.coerce.number().min(1, "O ID do imóvel é obrigatório"),
        }),
        response: {
          200: CreateInteresseResponse,
        },
      },
    },
    async (req, res) => controllerLeads.createLeads(req, res),
  );

  // ==========================================
  // ATUALIZAR LEAD / INTERESSE
  // ==========================================

  app.put(
    "/updateLead",
    {
      schema: {
        description: "Atualizar os dados de um Lead ou Interesse",
        tags: ["Leads"],
        body: z.object({
          idInteresse: z.coerce.number().min(1),
          nome: z.string().min(1).optional(),
          email: z.string().email("Email inválido").optional(),
          contacto: z.coerce.number().min(1).optional(),
          imovelId: z.coerce.number().min(1).optional(),
          observacoes: z.string().optional(),
        }),
        response: {
          200: InteresseSchema,
        },
      },
    },
    async (req, res) => controllerLeads.updateLeads(req, res),
  );

  // ==========================================
  // BUSCAR POR ID
  // ==========================================

  app.get(
    "/findByID/:idLeads",
    {
      schema: {
        description: "Buscar um Interesse pelo seu ID",
        tags: ["Leads"],
        params: z.object({
          idLeads: z.coerce.number().min(1),
        }),

        response: {
          200: z.object({
            idInteresse: z.number(),
            leadId: z.number(),
            imovelId: z.number(),
            observacoes: z.string(),
            dataInteresse: z.string().datetime(),

            imovel: z.object({
              titulo: z.string(),
              preco: z.number(),

              arquivos: z.array(
                z.object({
                  idArquivo: z.number(),
                  filename: z.string(),
                  urlfile: z.string(),
                  dataFile: z.string().datetime(),
                  local: z.string(),
                  tipoArqui: z.string(),
                  tipoFile: z.string(),
                  userId: z.number().nullable(),
                  mensagemId: z.number().nullable(),
                  imovelId: z.number().nullable(),
                }),
              ),
            }),

            lead: z.object({
              nome: z.string(),
              email: z.string(),
              contacto: z.number(),
            }),
          }),

          404: z.object({
            message: z.string(),
          }),

          500: z.object({
            message: z.string(),
          }),
        },
      },
    },
    async (req, res) => controllerLeads.getLeadById(req, res),
  );

  // ==========================================
  // BUSCAR TODOS
  // ==========================================

  app.get(
    "/findMany",
    {
      schema: {
        description: "Listar todos os interesses com os dados dos Leads e Imóveis",
        tags: ["Leads"],
        response: {
          200: z.array(InteresseSchema),
        },
      },
    },
    async (req, res) => controllerLeads.getLeadMany(req, res),
  );

  // ==========================================
  // ELIMINAR INTERESSE
  // ==========================================

  app.delete(
    "/deleteLeads/:idLeads",
    {
      schema: {
        description: "Eliminar um Interesse pelo seu ID",
        tags: ["Leads"],
        response: {
          200: z.object({
            message: z.string(),
          }),
        },
      },
    },
    async (req, res) => controllerLeads.deleteLead(req, res),
  );
  
}
