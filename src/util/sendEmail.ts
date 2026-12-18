import nodemailer from "nodemailer";
import { verification_codes } from "@repository/verifiCodes";

export interface senhaAgente {
  senha: String;
}


export interface senhaAgente  {
  senha: String
}


export class enviarEmail {
  private mensage!: string;
  private assunto!: string;
  private codes: verification_codes = new verification_codes();

  public async sendMail(email: string, accao: string, assunto: string) {
    try {
      const codigo = this.gerarCodigo();

      if (accao === "actualizar") {
        const codigo = this.gerarCodigo();

        await this.codes.insertCode(codigo, email);
        this.assunto = "Actualizar senha";
        this.mensage = `<h1 style="font-weight:normal;">Seu codigo de confirmação para alterar a sua senha <strong>${codigo}</strong></h1>`;
      } else if (accao === "Leads") {
        this.mensage = `<h1 style="font-weight:normal;"> ${assunto} <strong> ${email} </strong> </h1>`;
      } else if (accao === "Parceiros") {
        this.mensage = `<h1 style="font-weight:normal;"> ${assunto} <strong> ${email} </strong> </h1>`;
      }

      // Configurar o transporte do Nodemailer
      let transport = nodemailer.createTransport({
        service: "gmail",
        auth: {
          user: `${process.env.EMAIL_ACESS}`,
          pass: `${process.env.PASS_ACESS}`,
        },
        tls: {
          rejectUnauthorized: false,
        },
      });

      // Configurar o e-mail
      let message = {
        from: "grupoyoungoficial@gmail.com",
        to: `${email}`,
        subject: `${this.assunto}`,
        html: `${this.mensage}`,
      };

      // Enviar o e-mail
      await transport.sendMail(message);
      return codigo;
    } catch (error) {
      //console.error('Erro ao enviar e-mail:', error);
      throw new Error("Erro ao enviar e-mail");
    }
  }

  public gerarCodigo(): string {
    const digitos = "0123456789";
    let OTP = "";
    for (let index = 0; index < 4; index++) {
      OTP += digitos[Math.floor(Math.random() * 10)];
    }

    return OTP;
  }
}
