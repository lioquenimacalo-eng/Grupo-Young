import type { LoginUser } from "@model/dao";
import { prisma } from "../database/prisma";

export class adminYoung {
  async adminLogin(data: LoginUser) {
    try {
      const user = await prisma.user.findFirst({
        where: {
          email: data.email,
          role: "Admin",
        },
      });

      return user;
    } catch (error) {
      throw new Error("Error to login User!");
    }
  }

  async adminUpdate(data: LoginUser) {
    try {
      const user = await prisma.user.update({
        where: {
          idUser: data.idUser,
          role: "Admin",
        },
        data: {
          email: data.email,
          contacto: data.contacto,
          senha: data.senha,
        },
      });

      return user;
    } catch (error) {
      throw new Error("Error to update admin User!");
    }
  }

  async dashboard() {
    try {
      const totalCorretor = await prisma.user.count({ where: { role: "Corretor" } });

      const totalLeads = await prisma.user.count({ where: { role: "Leads" } });

      const totalParceiros = await prisma.user.count({ where: { role: "Parceiro" } });

      const totalImoveis = await prisma.imoveis.count();

      const totalImoveisVisitados = await prisma.imoveis.count({
        where: { interesses: { some: {} } },
      });

      const data = {
        totalCorretor,
        totalLeads,
        totalParceiros,
        totalImoveis,
        totalImoveisVisitados,
      };

      return data;
    } catch (error) {
      console.log(error);
      throw new Error("Error to get data");
    }
  }
}
