export type Moneda = "PEN" | "USD";
export type TipoPago = "cuenta" | "efectivo";
export type EstadoConciliacion = "pendiente" | "conciliado" | "parcial" | "oculto";
export type TipoMovimiento = "ingreso" | "egreso";

export interface Movimiento {
  id: string;
  tipo: TipoMovimiento;
  fecha: string;
  operacion: string;
  ordenante?: string;
  beneficiario?: string;
  descripcion: string;
  ctaDestino?: string;
  ctaOrigen?: string;
  importe: number;
  moneda: Moneda;
  estado: EstadoConciliacion;
  comprobantes: string[];
  categoria?: string;
  tipoPago: TipoPago;
}

export interface Comprobante {
  id: string;
  serieNumero: string;
  fechaEmision: string;
  fechaVencimiento: string;
  nombre: string;
  importeTotal: number;
  importeNeto: number;
  moneda: Moneda;
  tipo: "factura" | "boleta" | "nota_credito" | "nota_debito";
}

export interface SugerenciaConciliacion {
  movimiento: Movimiento;
  comprobante: Comprobante;
  scoreMatch: number;
}

export interface AdicionalConciliacion {
  tipo: "nota_credito" | "descuento" | "otro";
  descripcion: string;
  importe: number;
}

export interface ResumenConciliacion {
  saldo: number;
  porcentajeConciliado: number;
  totalComprobantesNeto: number;
  totalPagos: number;
  estado: "ok" | "parcial" | "exceso" | "sin_seleccion";
}

export interface KPIsConciliacion {
  totalOperaciones: number;
  importeTotal: number;
  moneda: Moneda;
  tcReferencial: number;
}