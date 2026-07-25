import type { Movimiento, Comprobante, KPIsConciliacion } from "@/types/conciliacion";

// Comprobantes PENDIENTE/SUGERIDO de mayo 2026 — candidatos a conciliar contra los abonos de junio
export const mockComprobantes: Comprobante[] = [
  { id: "c1", serieNumero: "F001 - 00001285", fechaEmision: "2026-05-02", fechaVencimiento: "2026-06-01", nombre: "Constructora Santa Rosa S.A.C.",          importeTotal: 3000.00, importeNeto: 3000.00, moneda: "PEN", tipo: "factura" },
  { id: "c2", serieNumero: "F001 - 00001286", fechaEmision: "2026-05-05", fechaVencimiento: "2026-07-04", nombre: "Inmobiliaria Los Portales S.A.",           importeTotal: 2000.00, importeNeto: 2000.00, moneda: "PEN", tipo: "factura" },
  { id: "c3", serieNumero: "F001 - 00001287", fechaEmision: "2026-05-07", fechaVencimiento: "2026-06-06", nombre: "Promotora Inmobiliaria del Sur E.I.R.L.",  importeTotal: 1500.00, importeNeto: 1500.00, moneda: "PEN", tipo: "factura" },
  { id: "c4", serieNumero: "F001 - 00001288", fechaEmision: "2026-05-09", fechaVencimiento: "2026-06-08", nombre: "Minera Volcán Compañía Minera S.A.A.",     importeTotal: 1250.00, importeNeto: 1250.00, moneda: "PEN", tipo: "factura" },
  { id: "c5", serieNumero: "F001 - 00001289", fechaEmision: "2026-05-12", fechaVencimiento: "2026-07-11", nombre: "Consorcio Vial Mantaro",                   importeTotal: 1750.00, importeNeto: 1750.00, moneda: "PEN", tipo: "factura" },
  { id: "c6", serieNumero: "F001 - 00001290", fechaEmision: "2026-05-14", fechaVencimiento: "2026-06-13", nombre: "Constructora Santa Rosa S.A.C.",           importeTotal: 1000.00, importeNeto: 1000.00, moneda: "PEN", tipo: "factura" },
  { id: "c7", serieNumero: "F001 - 00001291", fechaEmision: "2026-05-19", fechaVencimiento: "2026-06-18", nombre: "Inmobiliaria Los Portales S.A.",           importeTotal:  600.00, importeNeto:  600.00, moneda: "PEN", tipo: "factura" },
  { id: "c8", serieNumero: "F001 - 00001292", fechaEmision: "2026-05-22", fechaVencimiento: "2026-06-21", nombre: "Promotora Inmobiliaria del Sur E.I.R.L.",  importeTotal:  450.00, importeNeto:  450.00, moneda: "PEN", tipo: "factura" },
  { id: "c9", serieNumero: "F001 - 00001293", fechaEmision: "2026-05-26", fechaVencimiento: "2026-06-25", nombre: "Minera Volcán Compañía Minera S.A.A.",     importeTotal:  750.00, importeNeto:  750.00, moneda: "PEN", tipo: "factura" },
  { id: "c10", serieNumero: "F001 - 00001294", fechaEmision: "2026-05-29", fechaVencimiento: "2026-06-28", nombre: "Constructora Santa Rosa S.A.C.",          importeTotal:  751.40, importeNeto:  751.40, moneda: "PEN", tipo: "factura" },
];

// Bank movements ABONO Junio 2026 — cobros de clientes (banco BCP)
export const mockIngresos: Movimiento[] = [
  { id: "i1",  tipo: "ingreso", fecha: "2026-06-26", operacion: "4829103", ordenante: "CONSTRUCTORA SANTA ROSA SAC",      descripcion: "TRF F001-1294 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 751.40, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "i2",  tipo: "ingreso", fecha: "2026-06-26", operacion: "7563012", ordenante: "INMOBILIARIA LOS PORTALES SA",     descripcion: "TRF F001-1276 ABR BCP",    ctaDestino: "BCP CTA(S/) **0012", importe: 750.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "i3",  tipo: "ingreso", fecha: "2026-06-24", operacion: "3718420", ordenante: "VOLCAN CIA MINERA SAA",            descripcion: "TRF F001-1293 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 750.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "i4",  tipo: "ingreso", fecha: "2026-06-23", operacion: "2905831", ordenante: "PROMOTORA INMOB DEL SUR EIRL",    descripcion: "TRF F001-1292 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 450.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "i5",  tipo: "ingreso", fecha: "2026-06-20", operacion: "7231045", ordenante: "INMOBILIARIA LOS PORTALES SA",    descripcion: "DEP F001-1291 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 600.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "i6",  tipo: "ingreso", fecha: "2026-06-18", operacion: "5103847", ordenante: "CONSTRUCTORA SANTA ROSA SAC",     descripcion: "TRF F001-1290 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 1000.00, moneda: "PEN", estado: "conciliado", comprobantes: ["c6"], tipoPago: "cuenta" },
  { id: "i7",  tipo: "ingreso", fecha: "2026-06-16", operacion: "8924371", ordenante: "CONSORCIO VIAL MANTARO",          descripcion: "TRF F001-1289 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 1750.00, moneda: "PEN", estado: "pendiente",  comprobantes: [],     tipoPago: "cuenta" },
  { id: "i8",  tipo: "ingreso", fecha: "2026-06-12", operacion: "4017256", ordenante: "VOLCAN CIA MINERA SAA",           descripcion: "TRF F001-1288 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 1250.00, moneda: "PEN", estado: "pendiente",  comprobantes: [],     tipoPago: "cuenta" },
  { id: "i9",  tipo: "ingreso", fecha: "2026-06-09", operacion: "6348902", ordenante: "PROMOTORA INMOB DEL SUR EIRL",   descripcion: "TRF F001-1287 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 1500.00, moneda: "PEN", estado: "pendiente",  comprobantes: [],     tipoPago: "cuenta" },
  { id: "i10", tipo: "ingreso", fecha: "2026-06-05", operacion: "1927483", ordenante: "INMOBILIARIA LOS PORTALES SA",   descripcion: "TRF F001-1286 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 2000.00, moneda: "PEN", estado: "pendiente",  comprobantes: [],     tipoPago: "cuenta" },
  { id: "i11", tipo: "ingreso", fecha: "2026-06-03", operacion: "3841905", ordenante: "CONSTRUCTORA SANTA ROSA SAC",    descripcion: "TRF F001-1285 BCP",        ctaDestino: "BCP CTA(S/) **0012", importe: 3000.00, moneda: "PEN", estado: "conciliado", comprobantes: ["c1"], tipoPago: "cuenta" },
];

// Bank movements CARGO Junio 2026 — pagos a proveedores y gastos operativos
export const mockEgresos: Movimiento[] = [
  { id: "e1",  tipo: "egreso", fecha: "2026-06-30", operacion: "1748302", beneficiario: undefined,                         descripcion: "PAGO IGV JUNIO 2026 SUNAT",         ctaOrigen: "BCP CTA(S/) **0012", importe: 1450.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e2",  tipo: "egreso", fecha: "2026-06-27", operacion: "9102847", beneficiario: undefined,                         descripcion: "PLANILLA JUNIO 2026",               ctaOrigen: "BCP CTA(S/) **0012", importe: 4800.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e3",  tipo: "egreso", fecha: "2026-06-25", operacion: "2741039", beneficiario: "DIST NORTE PACASMAYO SRL",        descripcion: "PAG F005-98715 BCP",               ctaOrigen: "BCP CTA(S/) **0012", importe: 600.00,  moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e4",  tipo: "egreso", fecha: "2026-06-23", operacion: "5380192", beneficiario: "CORP ACEROS AREQUIPA SA",         descripcion: "PAG F002-87236 BCP",               ctaOrigen: "BCP CTA(S/) **0012", importe: 2000.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e5",  tipo: "egreso", fecha: "2026-06-21", operacion: "8019374", beneficiario: "FERRETERIA INDUSTRIAL LIMA EIRL", descripcion: "PAG F004-12343 BCP",               ctaOrigen: "BCP CTA(S/) **0012", importe: 1500.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e6",  tipo: "egreso", fecha: "2026-06-19", operacion: "4902815", beneficiario: "CEMENTOS PACASMAYO SAA",          descripcion: "PAG F003-45123 NETO BCP",          ctaOrigen: "BCP CTA(S/) **0012", importe: 2200.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e7",  tipo: "egreso", fecha: "2026-06-19", operacion: "6718340", beneficiario: "CEMENTOS PACASMAYO SAA",          descripcion: "DETRACCION F003-45123 B.NACION",   ctaOrigen: "BN CTA(**) **7234",  importe: 300.00,  moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e8",  tipo: "egreso", fecha: "2026-06-17", operacion: "3021847", beneficiario: "CORP ACEROS AREQUIPA SA",         descripcion: "PAG F002-87238 BCP",               ctaOrigen: "BCP CTA(S/) **0012", importe: 1250.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e9",  tipo: "egreso", fecha: "2026-06-13", operacion: "7459301", beneficiario: "DIST NORTE PACASMAYO SRL",        descripcion: "PAG F005-98716 BCP",               ctaOrigen: "BCP CTA(S/) **0012", importe: 750.00,  moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e10", tipo: "egreso", fecha: "2026-06-09", operacion: "2183047", beneficiario: "FERRETERIA INDUSTRIAL LIMA EIRL", descripcion: "PAG F004-12344 BCP",               ctaOrigen: "BCP CTA(S/) **0012", importe: 1000.00, moneda: "PEN", estado: "pendiente",   comprobantes: [],     tipoPago: "cuenta" },
  { id: "e11", tipo: "egreso", fecha: "2026-06-04", operacion: "5837290", beneficiario: "CEMENTOS PACASMAYO SAA",          descripcion: "PAG F003-45124 BCP",               ctaOrigen: "BCP CTA(S/) **0012", importe: 1750.00, moneda: "PEN", estado: "conciliado",  comprobantes: [],     tipoPago: "cuenta" },
];

export const kpisIngresos: KPIsConciliacion = {
  totalOperaciones: 11,
  importeTotal: 13801.40,
  moneda: "PEN",
  tcReferencial: 3.712,
};

export const kpisEgresos: KPIsConciliacion = {
  totalOperaciones: 11,
  importeTotal: 17600.00,
  moneda: "PEN",
  tcReferencial: 3.712,
};