import { prisma } from "../database/prisma";

export class verification_codes {
  private error!: Error;

  public async updateSenha(id: number, senha: string): Promise<any> {
    try {
      if (!id) {
        throw new Error("É necessário fornecer um email ou ID para atualizar a senha.");
      }

      const result = await prisma.user.updateMany({
        where: {idUser: id},
        data: {
          senha,
        },
      });

      console.log(result);
      return result;
    } catch (error) {
      return {
        message: "Ocorreu um erro ao atualizar os dados. Tente novamente mais tarde.",
        error,
      };
    }
  }

  public async insertCode(code: string, email: string): Promise<string | any | Error> {
    try {
      const verificationCode = await prisma.verificationCode.findFirst({
        where: { email: email },
      });

      if (verificationCode) {
        // Atualizar o código existente
        await prisma.verificationCode.updateMany({
          where: { email: email },
          data: {
            code: code,
            expiresAt: new Date(Date.now() + 1 * 60 * 1000), // 1 minuto de validade
          },
        });
      } else {
        // Criar um novo código
        await prisma.verificationCode.create({
          data: {
            code: code,
            email: email,
            expiresAt: new Date(Date.now() + 1 * 60 * 1000), // 1 minuto de validade
          },
        });
      }

      return verificationCode;
    } catch (error) {
      return this.error;
    }
  }

  public async getCode(code: string, email: string): Promise<string | any | Error> {
    try {
      const result = await prisma.verificationCode.findMany({
        where: {
          code: code,
          email: email,
        },
      });

      return result.length;
    } catch (error) {
      //console.error(this.error);
      return this.error;
    }
  }

  public async findyCode(email: string): Promise<string | any | Error> {
    try {
      const result = await prisma.verificationCode.findMany({
        where: {
          OR: [{ email: email }, { code: email }],
        },
        select: {
          code: true,
        },
      });

      return result[0].code;
    } catch (error) {
      //console.error(this.error);
      return this.error;
    }
  }

  public async users(email: string) {
    try {
      const result = await prisma.user.findFirst({
        where: {
          email,
        },
        select: {
          senha: true,
          tipoUser: true,
          id: true,
        },
      });

      return result;
    } catch (error) {
      return error;
    }
  }

  public async findByEmail(email: string) {
    try {
      const result = await prisma.user.findFirst({
        where: {
          email,
        },
      });

      return result;
    } catch (error) {
      // console.error(error)
      throw new Error("Error to find email " + error);
    }
  }
}
