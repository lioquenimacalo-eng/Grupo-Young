import { FastifyReply, FastifyRequest } from "fastify";
import { adminYoung } from "@repository/adminRepository";
import { Criptografia } from "util/criptografia";
import { LoginTypeUser, UpdateTypeUser } from "@model/dao";
import Jwt from "jsonwebtoken";

export class AdminController {
  private admin: adminYoung;
  private criptografar: Criptografia;

  constructor() {
    this.admin = new adminYoung();
    this.criptografar = new Criptografia();
  }

  async LoginUser(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    let data = LoginTypeUser.parse(req.body);

    try {
      const result = await this.admin.adminLogin(data);
      if (result) {
        const hash = result.senha || "não passou";

        const senha = this.criptografar.descriptografar(data.senha, hash);

        if (senha) {
          const token = Jwt.sign(result, data.senha, {
            expiresIn: "24h",
          });

          //console.log("login realizado com sucesso");
          return res.status(200).send({ token: token, message: true });
        }
      }
      console.log("Erro ao logar");

      return res.status(401).send();
    } catch (error) {
      console.error("errou", error);
      return res.status(500).send("Internal server Error !" + error);
    }
  }

  async dashboard(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      const result = await this.admin.dashboard();

      return res.status(200).send(result);
    } catch (error) {
      console.log(error);
      return res.status(500).send("Internal server Error !" + error);
    }
  }

  async updateAdmin(req: FastifyRequest, res: FastifyReply): Promise<FastifyReply> {
    try {
      const data = LoginTypeUser.parse(req.body);

      const result = await this.admin.adminUpdate(data);

      const token = Jwt.sign(result, data.senha, {
        expiresIn: "24h",
      });

      return res.status(200).send({ token: token, message: true });
    } catch (error) {
      return res.status(500).send("Internal Error Server!");
    }
  }
  
}
