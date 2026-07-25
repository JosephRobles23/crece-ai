### Perfil de Wendy

- Contadora con trayectoria en tributación, auditoría financiera y tesorería
- Experiencia en firmas Big 4 (KPMG), sector seguros, exportadoras y bolsa de valores
- Actualmente en Aceros Chilca: empresa en cambio de giro por dumping chino post-COVID
  - Antes producía bolas de acero para minas; ahora importa producto terminado de China con marca propia
- Estudia maestría en IA en San Marcos; usa Copilot, ChatGPT, Perplexity y Claude para reportes financieros
- Objetivo interno: automatizar procesos contables y reportar a gerencia cómo hacerlo

### Principales Dolores de las PYMEs

- Desorden general y falta de workflows definidos por área
- Sin organigrama claro: nadie sabe quién se encarga de qué
  - Problema crítico en auditorías: 20 requerimientos, todos deben cooperar con fecha límite
  - Sin funciones mapeadas, se multiplican las reuniones y se retrasan las entregas
- Herramientas más usadas: Excel, TXT, macros; sistemas más amigables como Sigo y Syscom
- ERPs como SAP fuera del alcance presupuestal de la mayoría de PYMEs

### Gestión Documental y Registro Manual

- Cuentas por cobrar y por pagar: registro mayoritariamente manual en Excel
- Ventas: digitalizadas vía SUNAT (factura emitida viaja al cliente automáticamente)
- Compras: problema mayor, no siempre llega el documento a tiempo
  - Ejemplo: jefe viaja en junio, presenta viáticos en julio, pero el período ya cerró
  - Solución ideal: foto del documento que derive automáticamente al sistema
- SIRE (Sistema Integrado de Registros Electrónicos): en mejora continua
  - Propuesta de SUNAT puede mostrar 100 documentos, pero la empresa solo tiene 15 en físico
  - Solo se declara lo que tiene sustento físico, no la propuesta automática

### API SUNAT y Conciliación

- Existe API de SUNAT para jalar comprobantes emitidos y recibidos
  - No todos los ERPs tienen integración directa; aún en proceso de adopción general
  - Cualquier tercero puede emitirte una factura con tu RUC: riesgo de gastos no reconocidos
- SIRE sí permite aceptar o rechazar comprobantes, pero requiere tener el físico como sustento
- Conciliación bancaria: área de tesorería separada del área de impuestos
  - Tesorería es muy delicada; empresas grandes usan circularizaciones (cartas de confirmación de saldo con bancos)
  - En PYMEs el control bancario es menor; bancos más usados: BCP, BBVA, Banco de la Nación
  - Banco de la Nación gestiona detracciones de empresas que ofrecen servicios
- Conciliación bancaria sí es automatizable con movimientos diarios
  - Subir estado de cuenta a plataforma compartida y redirigir por concepto a cada área
  - Derivar notificación por área en vez de hacer reuniones para cada movimiento

### Automatización con IA: Visión de Wendy

- Escáner de documentos con palabras clave para derivar automáticamente a cuenta contable
  - Ejemplo: “máquina soldadora” mayor a 1/4 UIT = activo fijo, se registra en cuenta específica
  - Nadie registra manualmente: la IA reconoce, clasifica y almacena
- IA ya se usa en auditorías, pero siempre bajo supervisión de persona con experiencia
  - Gerencia no acepta datos erróneos: validación humana sigue siendo obligatoria
- Predicción de comportamiento de clientes y proveedores: viable si hay histórico
  - Clientes que pagan tarde, con intereses o en fecha: patrón predecible
  - Contratos con proveedores permiten anticipar próximos pagos

### Validación del Mock-up “Crece”

- Concepto validado: agente de IA con acceso a base de datos del ERP consultable en lenguaje natural
- Funcionalidad de antigüedad de cartera (aging) destacada como muy útil
  - Cuentas por cobrar próximas a vencer: dato crítico para el día a día de cobranzas
- Sugerencia: usar “clientes” y “proveedores” como etiquetas explícitas en dashboards de morosidad
- WhatsApp como canal del agente: viable si los usuarios están identificados
  - Enviar foto de factura por WhatsApp para que el agente la escanee y actualice la base de datos
  - Wendy lo ve factible si el sistema parametriza bien los documentos recibidos
- Para PYMEs con 5 a 10 facturas: Crece ya les conviene
  - Gerentes de PYMEs no tienen reportes complejos; el agente les da visibilidad sin necesitar contador

### Formato SIRE Compartido por Wendy

- Compartió en pantalla el encabezado TXT del SIRE (formato de compras)
- Campos clave: RUC (11 dígitos), razón social, período, fecha de emisión, tipo de documento (01 = factura, 03 = boleta), serie, número, RUC del proveedor, valores en soles
- Todos los sistemas están migrando a este formato; adoptarlo sería un diferenciador para Crece
  - Con este formato, cualquier empresa puede subir su data al SIRE sin sistema adicional
- Wendy enviará el encabezado por correo a Joseph

### Próximos Pasos

- **Enviar encabezado TXT del SIRE (formato de compras) a Joseph** (Wendy)
  - Sin datos sensibles; sirve como referencia para estructurar la base de datos de Crece.
- **Adoptar el formato SIRE como estructura base de Crece**
  - Wendy confirmó que todos los sistemas están migrando a este estándar; alinearse sería un diferenciador clave.
- **Incorporar etiquetas "clientes" y "proveedores" en dashboards de morosidad**
  - Mejora la legibilidad para cualquier usuario sin conocimiento contable.