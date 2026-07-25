import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

type ComprobantePayload = {
  serie: string;
  numero: string;
  fechaEmision: string;
  fechaVencimiento: string;
  importe: number;
  moneda: "PEN" | "USD";
};

type NotificarPayload = {
  to: string;
  cliente: string;
  empresa: string;
  comprobantes: ComprobantePayload[];
};

function fmtDate(d: string) {
  return new Date(d + "T00:00:00").toLocaleDateString("es-PE");
}

function fmtMonto(v: number, m: "PEN" | "USD") {
  const num = v.toLocaleString("es-PE", { minimumFractionDigits: 2 });
  return m === "USD" ? `US$ ${num}` : `S/ ${num}`;
}

function buildHtml(cliente: string, empresa: string, comprobantes: ComprobantePayload[]): string {
  const esMultiple = comprobantes.length > 1;

  const tableRows = comprobantes
    .map(
      (c) => `
      <tr>
        <td style="padding:12px 16px;border-bottom:1px solid #E5E0D5;font-size:13px;color:#2C3320;font-weight:600;">
          ${c.serie}-${c.numero}
        </td>
        <td style="padding:12px 16px;border-bottom:1px solid #E5E0D5;font-size:13px;color:#7A8B6F;">
          ${fmtDate(c.fechaEmision)}
        </td>
        <td style="padding:12px 16px;border-bottom:1px solid #E5E0D5;font-size:13px;color:#7A8B6F;">
          ${fmtDate(c.fechaVencimiento)}
        </td>
        <td style="padding:12px 16px;border-bottom:1px solid #E5E0D5;font-size:13px;color:#2C3320;font-weight:700;text-align:right;">
          ${fmtMonto(c.importe, c.moneda)}
        </td>
      </tr>`
    )
    .join("");

  const detailRows = comprobantes[0]
    ? `
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <tr>
          <td style="padding:14px 0;border-bottom:1px solid #E5E0D5;font-size:14px;color:#7A8B6F;">Número de comprobante</td>
          <td style="padding:14px 0;border-bottom:1px solid #E5E0D5;font-size:14px;color:#2C3320;font-weight:700;text-align:right;">${comprobantes[0].serie}-${comprobantes[0].numero}</td>
        </tr>
        <tr>
          <td style="padding:14px 0;border-bottom:1px solid #E5E0D5;font-size:14px;color:#7A8B6F;">Fecha de emisión</td>
          <td style="padding:14px 0;border-bottom:1px solid #E5E0D5;font-size:14px;color:#2C3320;font-weight:700;text-align:right;">${fmtDate(comprobantes[0].fechaEmision)}</td>
        </tr>
        <tr>
          <td style="padding:14px 0;border-bottom:1px solid #E5E0D5;font-size:14px;color:#7A8B6F;">Fecha de vencimiento</td>
          <td style="padding:14px 0;border-bottom:1px solid #E5E0D5;font-size:14px;color:#2C3320;font-weight:700;text-align:right;">${fmtDate(comprobantes[0].fechaVencimiento)}</td>
        </tr>
        <tr>
          <td style="padding:14px 0;border-bottom:1px solid #E5E0D5;font-size:14px;color:#2C3320;font-weight:700;">Monto</td>
          <td style="padding:14px 0;border-bottom:1px solid #E5E0D5;font-size:14px;color:#2C3320;font-weight:700;text-align:right;">${fmtMonto(comprobantes[0].importe, comprobantes[0].moneda)}</td>
        </tr>
      </table>`
    : "";

  const comprobanteSection = esMultiple
    ? `
      <table style="width:100%;border-collapse:collapse;margin:20px 0;">
        <thead>
          <tr style="background:#F8F6EF;">
            <th style="padding:10px 16px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#7A8B6F;border-bottom:2px solid #E5E0D5;">Serie-Número</th>
            <th style="padding:10px 16px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#7A8B6F;border-bottom:2px solid #E5E0D5;">Emisión</th>
            <th style="padding:10px 16px;text-align:left;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#7A8B6F;border-bottom:2px solid #E5E0D5;">Vencimiento</th>
            <th style="padding:10px 16px;text-align:right;font-size:11px;text-transform:uppercase;letter-spacing:0.08em;color:#7A8B6F;border-bottom:2px solid #E5E0D5;">Monto</th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>`
    : detailRows;

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title>Recordatorio de cobro</title>
</head>
<body style="margin:0;padding:0;background:#f0ede6;font-family:'IBM Plex Sans',Arial,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background:#f0ede6;padding:32px 0;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(0,0,0,0.08);">

          <!-- Header -->
          <tr>
            <td style="padding:24px 32px;border-bottom:3px solid #4A5B3C;">
              <span style="font-size:22px;font-weight:800;color:#4A5B3C;letter-spacing:-0.03em;">
                Tesor<span style="color:#FF5733;">ito</span>
              </span>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:36px 32px;">
              <p style="margin:0 0 16px;font-size:16px;color:#2C3320;">
                Estimado <strong>${cliente}</strong>,
              </p>
              <p style="margin:0 0 24px;font-size:14px;color:#5A6B4C;line-height:1.7;">
                Nos ponemos en contacto de parte de <strong>${empresa}</strong>, para recordarle
                que se ${esMultiple ? "encuentran pendientes de pago los siguientes comprobantes" : "encuentra pendiente de pago el siguiente comprobante"}:
              </p>

              ${comprobanteSection}

              <p style="margin:24px 0 8px;font-size:14px;color:#5A6B4C;line-height:1.7;">
                Le agradecemos su pronta atención a este pago.
              </p>
              <p style="margin:0 0 4px;font-size:14px;color:#5A6B4C;">Saludos cordiales,</p>
              <p style="margin:0;font-size:14px;color:#2C3320;font-weight:600;">${empresa}</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 32px;background:#F8F6EF;border-top:1px solid #E5E0D5;">
              <p style="margin:0;font-size:12px;color:#7A8B6F;">
                Enviado con&nbsp;
                <strong style="color:#4A5B3C;">Tesor<span style="color:#FF5733;">ito</span></strong>
                &nbsp;· Plataforma financiera para PYMEs peruanas
              </p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export async function POST(req: NextRequest) {
  try {
    const body: NotificarPayload = await req.json();
    const { to, cliente, empresa, comprobantes } = body;

    if (!to || !cliente || !comprobantes?.length) {
      return NextResponse.json({ error: "Faltan campos requeridos" }, { status: 400 });
    }

    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST || "smtp.gmail.com",
      port: Number(process.env.SMTP_PORT || 587),
      secure: false,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });

    const seriesLabel =
      comprobantes.length === 1
        ? `${comprobantes[0].serie}-${comprobantes[0].numero}`
        : `${comprobantes.length} comprobantes`;

    await transport.sendMail({
      from: process.env.SMTP_FROM,
      to,
      subject: `Recordatorio de cobro — ${seriesLabel}`,
      html: buildHtml(cliente, empresa || "Crece", comprobantes),
    });

    return NextResponse.json({ ok: true });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Error desconocido";
    console.error("[notificar]", msg);
    return NextResponse.json({ error: msg }, { status: 500 });
  }
}