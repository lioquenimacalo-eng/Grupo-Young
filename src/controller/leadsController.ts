import { FastifyReply, FastifyRequest } from "fastify";
import { Leads } from "@repository/leadsRepository";
import { CreateTypeInteresse, UpdateTypeInteresse } from "@model/dao";

export class leadsController {
  private Lead: Leads;

  constructor() {
    this.Lead = new Leads();
  }

  async createLeads(req: FastifyRequest, res: FastifyReply) {
    const data = CreateTypeInteresse.parse(req.body);

    try {
      const result = await this.Lead.createLeads(data);

      if (!result) {
        return res.status(200).send("Failure to create Leads if exists!");
      }

      console.log(result);

      return res.status(201).send(result);
    } catch (error) {
      console.error(error);
      return res.status(500).send("Internal error server!");
    }
  }

  async updateLeads(req: FastifyRequest, res: FastifyReply) {
    const data = UpdateTypeInteresse.parse(req.body);

    try {
      const result = await this.Lead.updateLeads(data);

      if (result === null) {
        return res.status(400).send("Failure to update Lead if not exists!");
      }

      return res.status(201).send(result);
    } catch (error) {
      return res.status(500).send("Internal error server!" + error);
    }
  }

  async deleteLead(req: FastifyRequest, res: FastifyReply) {
    const id = Number((req.params as any).idLeads);

    try {
      const result = await this.Lead.deleteLeads(Number(id));

      if (result === null) {
        return res.status(400).send("Failure to delete Lead not found!");
      }

      return res.status(200).send(result);
    } catch (error) {
      return res.status(500).send("Internal error server!" + error);
    }
  }

  async getLeadById(req: FastifyRequest, res: FastifyReply) {
    try {
      const id = Number((req.params as any).idLeads);

      const result = await this.Lead.findByIdLeads(id);

      if (!result) {
        return res.status(404).send({
          message: "Interesse não encontrado",
        });
      }

      // Converter datas para strings ISO
      const response = {
        ...result,

        dataInteresse: result.dataInteresse.toISOString(),

        imovel: {
          ...result.imovel,

          arquivos: result.imovel.arquivos.map((arquivo) => ({
            ...arquivo,
            dataFile: arquivo.dataFile.toISOString(),
          })),
        },
      };

   

      return res.status(200).send(response);
    } catch (error) {
      // console.error("ERRO AO BUSCAR INTERESSE:");

      // console.error(error);

      return res.status(500).send({
        message: "Erro interno ao buscar interesse",
      });
    }
  }

  async getLeadMany(req: FastifyRequest, res: FastifyReply) {
    try {
      const result = await this.Lead.findManyLeads();

      if (!result || result.length === 0) {
        return res.status(404).send({
          message: "Interesse não encontrado",
        });
      }

      console.log(result);

      return res.status(200).send(result);
    } catch (error) {
      return res.status(500).send("Internal error server!");
    }
  }

}
