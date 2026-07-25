// ── Types ──────────────────────────────────────────────────────────────
export interface StoryStep {
  title: string;
  content: string;
  icon: string;
}

export interface QuizOption {
  text: string;
  correct: boolean;
}

export interface QuizQuestion {
  question: string;
  options: QuizOption[];
  explanation: string;
}

export interface Lesson {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  story: StoryStep[];
  quiz: QuizQuestion[];
}

export interface Course {
  id: string;
  title: string;
  description: string;
  icon: string;
  color: string;
  colorBg: string;
  difficulty: "Básico" | "Intermedio" | "Avanzado";
  lessons: Lesson[];
}

export interface LeaderboardUser {
  rank: number;
  name: string;
  xp: number;
  level: string;
  avatar: string;
}

export interface WeeklyChallenge {
  id: string;
  title: string;
  description: string;
  xpBonus: number;
  target: number;
  current: number;
  courseId: string;
  daysLeft: number;
  icon: string;
}

export interface FlashQuizQuestion {
  question: string;
  options: QuizOption[];
  explanation: string;
  courseId: string;
}

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  courseId?: string;
  requirement: string;
}

export interface UserLevel {
  name: string;
  minXp: number;
  icon: string;
}

// ── Levels ─────────────────────────────────────────────────────────────
export const USER_LEVELS: UserLevel[] = [
  { name: "Aprendiz", minXp: 0, icon: "🌱" },
  { name: "Emprendedor", minXp: 500, icon: "🚀" },
  { name: "Empresario", minXp: 1500, icon: "💼" },
  { name: "Maestro", minXp: 3000, icon: "👑" },
  { name: "Leyenda", minXp: 5000, icon: "⭐" },
];

// ── Badges ─────────────────────────────────────────────────────────────
export const BADGES: Badge[] = [
  { id: "b-formal", name: "Formalizado", description: "Completaste el módulo de Formalización", icon: "📋", courseId: "formalizacion", requirement: "Completar todas las lecciones de Formalización" },
  { id: "b-comprobantes", name: "Experto en Comprobantes", description: "Completaste el módulo de Comprobantes", icon: "📄", courseId: "comprobantes", requirement: "Completar todas las lecciones de Comprobantes" },
  { id: "b-sunat", name: "Amigo de SUNAT", description: "Completaste el módulo de Obligaciones SUNAT", icon: "🏛️", courseId: "obligaciones-sunat", requirement: "Completar todas las lecciones de Obligaciones SUNAT" },
  { id: "b-flujo", name: "Tesorero", description: "Completaste el módulo de Flujo de Caja", icon: "💰", courseId: "flujo-de-caja", requirement: "Completar todas las lecciones de Flujo de Caja" },
  { id: "b-detracciones", name: "Blindado", description: "Completaste el módulo de Detracciones", icon: "🛡️", courseId: "detracciones", requirement: "Completar todas las lecciones de Detracciones" },
  { id: "b-first", name: "Primer Paso", description: "Completaste tu primera lección", icon: "🎯", requirement: "Completar 1 lección" },
  { id: "b-streak3", name: "En Racha", description: "3 días seguidos aprendiendo", icon: "🔥", requirement: "Racha de 3 días" },
  { id: "b-streak7", name: "Imparable", description: "7 días seguidos aprendiendo", icon: "⚡", requirement: "Racha de 7 días" },
  { id: "b-constante", name: "Constante", description: "Completaste 4 desafíos semanales seguidos", icon: "🏆", requirement: "4 desafíos semanales consecutivos" },
  { id: "b-quiz-master", name: "Quiz Master", description: "Respondiste 10 quiz relámpago correctamente", icon: "🧠", requirement: "10 respuestas correctas en quiz relámpago" },
  { id: "b-all-clear", name: "Graduado Krece", description: "Completaste todos los módulos", icon: "🎓", requirement: "Completar los 5 módulos" },
];

// ── Leaderboard ────────────────────────────────────────────────────────
export const LEADERBOARD: LeaderboardUser[] = [
  { rank: 1, name: "Carlos M.", xp: 4850, level: "Leyenda", avatar: "👨‍💼" },
  { rank: 2, name: "María L.", xp: 3920, level: "Maestro", avatar: "👩‍💼" },
  { rank: 3, name: "José P.", xp: 3410, level: "Maestro", avatar: "👨‍🔧" },
  { rank: 4, name: "Ana R.", xp: 2780, level: "Empresario", avatar: "👩‍🍳" },
  { rank: 5, name: "Luis G.", xp: 2350, level: "Empresario", avatar: "👨‍🌾" },
  { rank: 6, name: "Rosa T.", xp: 1890, level: "Empresario", avatar: "👩‍💻" },
  { rank: 7, name: "Pedro S.", xp: 1450, level: "Emprendedor", avatar: "👨‍🏫" },
  { rank: 8, name: "Carmen V.", xp: 1120, level: "Emprendedor", avatar: "👩‍⚕️" },
  { rank: 9, name: "Diego F.", xp: 780, level: "Emprendedor", avatar: "👨‍🎨" },
  { rank: 10, name: "Lucía H.", xp: 420, level: "Aprendiz", avatar: "👩‍🎓" },
];

// ── Weekly Challenge ───────────────────────────────────────────────────
export const WEEKLY_CHALLENGE: WeeklyChallenge = {
  id: "wc-1",
  title: "Domina los Comprobantes",
  description: "Completa 3 lecciones del módulo de Comprobantes de Pago esta semana",
  xpBonus: 200,
  target: 3,
  current: 1,
  courseId: "comprobantes",
  daysLeft: 4,
  icon: "📄",
};

// ── Flash Quiz ─────────────────────────────────────────────────────────
export const FLASH_QUIZ: FlashQuizQuestion[] = [
  {
    question: "¿Cuál es el documento que SUNAT exige para ventas mayores a S/ 700?",
    options: [
      { text: "Boleta de venta", correct: false },
      { text: "Factura electrónica", correct: true },
      { text: "Nota de crédito", correct: false },
      { text: "Guía de remisión", correct: false },
    ],
    explanation: "Para ventas a empresas (con RUC) o montos mayores a S/ 700, se debe emitir factura electrónica. La boleta es para consumidores finales.",
    courseId: "comprobantes",
  },
  {
    question: "¿Qué régimen tributario tiene el límite de ingresos más bajo?",
    options: [
      { text: "Régimen General", correct: false },
      { text: "Régimen Especial (RER)", correct: false },
      { text: "Nuevo RUS (NRUS)", correct: true },
      { text: "Régimen MYPE Tributario", correct: false },
    ],
    explanation: "El NRUS tiene un límite de S/ 96,000 anuales (S/ 8,000 mensuales). Es el más simple pero el más restrictivo.",
    courseId: "formalizacion",
  },
  {
    question: "¿Cada cuánto se presenta la declaración mensual de IGV-Renta?",
    options: [
      { text: "Cada 15 días", correct: false },
      { text: "Mensualmente según cronograma SUNAT", correct: true },
      { text: "Trimestralmente", correct: false },
      { text: "Solo al fin de año", correct: false },
    ],
    explanation: "La declaración de IGV-Renta se presenta cada mes, según el último dígito de tu RUC y el cronograma que publica SUNAT.",
    courseId: "obligaciones-sunat",
  },
  {
    question: "¿Qué es la detracción?",
    options: [
      { text: "Un impuesto adicional al IGV", correct: false },
      { text: "Un descuento obligatorio que el comprador deposita en una cuenta del Banco de la Nación", correct: true },
      { text: "Una multa por no pagar a tiempo", correct: false },
      { text: "Un beneficio tributario para PYMEs", correct: false },
    ],
    explanation: "La detracción es un porcentaje que el comprador retiene y deposita en la cuenta de detracciones del vendedor en el Banco de la Nación. Sirve para asegurar el pago de impuestos.",
    courseId: "detracciones",
  },
  {
    question: "¿Por qué es importante separar el dinero personal del dinero del negocio?",
    options: [
      { text: "Porque SUNAT te multa si no lo haces", correct: false },
      { text: "Para saber exactamente cuánto gana y gasta tu negocio", correct: true },
      { text: "Porque el banco te lo exige", correct: false },
      { text: "No es necesario si eres persona natural", correct: false },
    ],
    explanation: "Separar las finanzas personales de las del negocio te permite conocer la rentabilidad real de tu empresa y tomar mejores decisiones. Es una práctica fundamental de gestión.",
    courseId: "flujo-de-caja",
  },
];

// ── Courses ────────────────────────────────────────────────────────────

export const COURSES: Course[] = [
  // ─── MÓDULO 1: Formalización ─────────────────────────────────────────
  {
    id: "formalizacion",
    title: "Formalización de tu Negocio",
    description: "Aprende paso a paso cómo formalizar tu negocio en Perú: desde obtener tu RUC hasta elegir el régimen tributario ideal.",
    icon: "📋",
    color: "#1DA85A",
    colorBg: "#E8F8EF",
    difficulty: "Básico",
    lessons: [
      {
        id: "f-1",
        title: "¿Qué es el RUC y por qué lo necesitas?",
        description: "Entiende qué es el Registro Único de Contribuyentes y cómo obtenerlo.",
        xpReward: 50,
        story: [
          { title: "Rosa quiere crecer", content: "Rosa tiene su bodega en San Juan de Lurigancho hace 3 años. Vende abarrotes, productos de limpieza y algunos snacks. Sus clientes le pagan en efectivo y ella anota todo en un cuaderno. Pero últimamente, restaurantes del barrio le piden factura para comprarle al por mayor. Sin factura, pierde esos clientes.", icon: "🏪" },
          { title: "¿Qué es el RUC?", content: "El RUC (Registro Único de Contribuyentes) es como el DNI de tu negocio ante SUNAT. Es un número de 11 dígitos que te identifica como contribuyente. Sin RUC no puedes emitir facturas, y sin facturas no puedes vender a empresas. El RUC puede ser de Persona Natural (tu mismo DNI + 10 al inicio) o de Persona Jurídica (empresa constituida).", icon: "🪪" },
          { title: "¿Cómo obtener tu RUC?", content: "Rosa fue a la oficina de SUNAT más cercana con su DNI y un recibo de luz de su bodega. También puede hacerlo por internet en sunat.gob.pe con su Clave SOL. El trámite es gratuito y en el mismo día ya tenía su RUC. Tip: Si ya tienes DNI, tu RUC de persona natural empieza con '10' + tu número de DNI.", icon: "🏛️" },
          { title: "Rosa ya tiene RUC", content: "Con su RUC 10456789012, Rosa ahora puede emitir comprobantes de pago. El restaurante 'El Sabor de Casa' le hizo su primer pedido grande: S/ 2,400 en abarrotes. Rosa emitió su primera factura electrónica y cobró el pago completo. ¡Su negocio acaba de subir de nivel!", icon: "🎉" },
        ],
        quiz: [
          { question: "¿Qué necesita Rosa para vender a empresas?", options: [{ text: "Solo su DNI", correct: false }, { text: "Un RUC y emitir facturas", correct: true }, { text: "Una cuenta bancaria", correct: false }], explanation: "Para vender a empresas necesitas tener RUC y emitir facturas electrónicas. El DNI solo no basta porque las empresas necesitan sustentar sus compras." },
          { question: "¿Cuánto cuesta sacar el RUC?", options: [{ text: "S/ 50", correct: false }, { text: "Es gratuito", correct: true }, { text: "S/ 100", correct: false }], explanation: "Obtener tu RUC en SUNAT es completamente gratuito. Puedes hacerlo en cualquier oficina de SUNAT o por internet con tu Clave SOL." },
        ],
      },
      {
        id: "f-2",
        title: "Regímenes tributarios: ¿cuál te conviene?",
        description: "Conoce los 4 regímenes y elige el mejor para tu nivel de ingresos.",
        xpReward: 75,
        story: [
          { title: "Rosa no sabe cuánto pagar", content: "Rosa ya tiene su RUC pero está confundida: ¿cuánto debe pagar de impuestos? Su vecino le dice que pague S/ 20 al mes, su primo le dice que necesita contador. La verdad es que depende del régimen tributario que elija. En Perú hay 4 opciones y cada una tiene reglas diferentes.", icon: "🤔" },
          { title: "Los 4 regímenes", content: "1) NRUS: Pagas una cuota fija de S/ 20 o S/ 50 al mes. Solo emites boletas. Límite: S/ 8,000/mes.\n2) RER: Pagas 1.5% de tus ingresos mensuales. Emites facturas. Límite: S/ 525,000/año.\n3) Régimen MYPE: Pagas 1% si ganas hasta 300 UIT (S/ 1,545,000). Ideal para PYMEs en crecimiento.\n4) Régimen General: Sin límite de ingresos. Pagas 29.5% de utilidades. Necesitas contador.", icon: "📊" },
          { title: "¿Cuál le conviene a Rosa?", content: "Rosa vende alrededor de S/ 5,000 al mes. Como quiere emitir facturas (sus clientes restaurantes se lo piden), el NRUS no le sirve (solo permite boletas). El RER es perfecto para ella: paga 1.5% de sus ventas = S/ 75 al mes. Puede emitir facturas y no necesita llevar libros contables completos.", icon: "💡" },
          { title: "Rosa elige su régimen", content: "Rosa se inscribió en el RER desde la página de SUNAT. Ahora paga S/ 75 mensuales de impuestos y puede emitir facturas a sus clientes restaurantes. Antes perdía ventas de S/ 2,400 al mes por no tener facturas. Ahora, pagando S/ 75 de impuestos, gana S/ 2,325 más que antes. ¡La formalización sí paga!", icon: "✅" },
        ],
        quiz: [
          { question: "Si Rosa vende S/ 5,000 al mes y necesita emitir facturas, ¿qué régimen le conviene?", options: [{ text: "NRUS (S/ 20/mes)", correct: false }, { text: "RER (1.5% de ingresos)", correct: true }, { text: "Régimen General", correct: false }], explanation: "El NRUS no permite emitir facturas. El RER es ideal porque Rosa paga solo 1.5% de sus ingresos (S/ 75) y puede emitir facturas." },
          { question: "¿Cuál es el límite mensual del NRUS?", options: [{ text: "S/ 5,000", correct: false }, { text: "S/ 8,000", correct: true }, { text: "S/ 15,000", correct: false }], explanation: "El Nuevo RUS tiene un límite de S/ 8,000 mensuales (S/ 96,000 anuales). Si superas ese monto, debes cambiar de régimen." },
        ],
      },
      {
        id: "f-3",
        title: "Licencia de funcionamiento municipal",
        description: "Sin licencia tu local puede ser clausurado. Aprende a obtenerla.",
        xpReward: 50,
        story: [
          { title: "La visita del fiscalizador", content: "Un martes por la mañana, un fiscalizador de la municipalidad visitó la bodega de Rosa. Le pidió su licencia de funcionamiento. Rosa no la tenía. El fiscalizador le dejó una notificación: tenía 15 días para regularizar o le cerrarían el local. Rosa se asustó, pero decidió actuar rápido.", icon: "😰" },
          { title: "¿Qué es la licencia de funcionamiento?", content: "Es el permiso que te da la municipalidad de tu distrito para operar un negocio en un local. Sin ella, técnicamente estás operando de manera ilegal. Cada municipalidad tiene sus propios requisitos y costos, pero en general necesitas: DNI, RUC, contrato de alquiler o título de propiedad, y declaración jurada de seguridad.", icon: "📜" },
          { title: "Rosa tramita su licencia", content: "Rosa fue a la municipalidad de San Juan de Lurigancho con sus documentos. El costo fue S/ 120 (varía según distrito y tamaño del local). Le pidieron que su local cumpliera con normas de seguridad básicas: extintor vigente, señalización de salida, y botiquín. En 5 días hábiles le entregaron su licencia.", icon: "🏢" },
          { title: "Negocio al día", content: "Ahora Rosa tiene su licencia pegada en la pared de su bodega, visible para todos. Cuando volvió el fiscalizador, todo estaba en orden. Además, sus proveedores la ven más seria y le ofrecen mejores condiciones de crédito. La formalización genera confianza.", icon: "🎊" },
        ],
        quiz: [
          { question: "¿Qué pasa si operas sin licencia de funcionamiento?", options: [{ text: "Nada, es opcional", correct: false }, { text: "La municipalidad puede clausurar tu local", correct: true }, { text: "Solo pagas una multa pequeña", correct: false }], explanation: "La licencia de funcionamiento es obligatoria. Sin ella, la municipalidad puede clausurar tu local y aplicar multas." },
          { question: "¿Dónde se tramita la licencia?", options: [{ text: "En SUNAT", correct: false }, { text: "En la municipalidad de tu distrito", correct: true }, { text: "En el banco", correct: false }], explanation: "La licencia se tramita en la municipalidad del distrito donde está ubicado tu local. Cada municipalidad tiene sus propios costos y requisitos." },
        ],
      },
      {
        id: "f-4",
        title: "Clave SOL: tu llave digital a SUNAT",
        description: "Aprende a usar la Clave SOL para hacer trámites en línea sin ir a oficinas.",
        xpReward: 50,
        story: [
          { title: "Rosa pierde medio día en SUNAT", content: "Cada vez que Rosa necesita hacer un trámite con SUNAT, pierde medio día: el viaje en combi, la cola, la espera. Un día, la señora del módulo de atención le dijo: 'Señora, todo esto lo puede hacer desde su celular con su Clave SOL'. Rosa no sabía qué era eso.", icon: "⏰" },
          { title: "¿Qué es la Clave SOL?", content: "La Clave SOL es tu usuario y contraseña para entrar al portal de SUNAT en internet (sol.sunat.gob.pe). Con ella puedes: emitir facturas electrónicas, presentar declaraciones mensuales, consultar tu estado tributario, generar reportes, y hacer casi todo sin salir de tu negocio. Es gratuita y viene con tu RUC.", icon: "🔑" },
          { title: "Activando la Clave SOL", content: "Rosa ya tenía su Clave SOL pero nunca la había activado. Fue a sunat.gob.pe, ingresó su RUC, su usuario (que es su RUC) y la contraseña que le dieron cuando sacó su RUC. El sistema le pidió cambiar la contraseña. Ella puso una que pudiera recordar y la anotó en un lugar seguro.", icon: "💻" },
          { title: "Rosa opera desde su celular", content: "Ahora Rosa emite sus facturas desde el celular en 2 minutos. Ya no pierde medio día yendo a SUNAT. Incluso puede ver si sus clientes tienen deudas antes de darles crédito. La Clave SOL le ahorró tiempo y le dio más control sobre su negocio.", icon: "📱" },
        ],
        quiz: [
          { question: "¿Cuánto cuesta la Clave SOL?", options: [{ text: "S/ 30", correct: false }, { text: "Es gratuita", correct: true }, { text: "Depende del régimen", correct: false }], explanation: "La Clave SOL es completamente gratuita y se entrega automáticamente cuando obtienes tu RUC." },
          { question: "¿Qué puedes hacer con la Clave SOL?", options: [{ text: "Solo consultar deudas", correct: false }, { text: "Emitir facturas, declarar impuestos y consultar tu estado tributario", correct: true }, { text: "Solo pagar impuestos", correct: false }], explanation: "La Clave SOL te da acceso a casi todos los servicios de SUNAT en línea: facturación, declaraciones, consultas, reportes y más." },
        ],
      },
      {
        id: "f-5",
        title: "Beneficios de formalizarte",
        description: "Descubre por qué la formalización es una inversión, no un gasto.",
        xpReward: 75,
        story: [
          { title: "El dilema de Rosa", content: "Rosa tiene una amiga, Doña Carmen, que también tiene bodega pero no se ha formalizado. Carmen le dice: '¿Para qué formalizarte? Solo es gastar plata en impuestos.' Rosa también lo pensaba antes, pero después de 3 meses formalizada, los números cuentan otra historia.", icon: "🤷‍♀️" },
          { title: "Los números de Rosa", content: "Antes de formalizarse, Rosa vendía S/ 5,000/mes solo a vecinos. Ahora vende S/ 8,500/mes porque sus clientes restaurantes le compran al por mayor. Paga S/ 127 de impuestos (RER 1.5%), pero gana S/ 3,373 más que antes. Además, el Banco de Crédito le aprobó un préstamo de S/ 10,000 para ampliar su bodega — algo imposible sin RUC.", icon: "📈" },
          { title: "Beneficios que no sabías", content: "Con RUC y facturas, Rosa ahora puede:\n• Vender al Estado (compras estatales por Perú Compras)\n• Acceder a préstamos bancarios con tasas preferenciales\n• Participar en ferias y programas de PRODUCE\n• Deducir gastos del negocio (alquiler, luz, mercadería)\n• Asegurar a sus trabajadores en EsSalud\n• Tener respaldo legal en disputas comerciales", icon: "🌟" },
          { title: "Doña Carmen se convence", content: "Rosa le mostró sus números a Doña Carmen. La diferencia era clara: formalizarse le costaba S/ 127 al mes pero le generaba S/ 3,373 adicionales. Carmen fue a SUNAT la semana siguiente. Hoy ambas se apoyan mutuamente con sus negocios formales. La formalización no es un gasto — es la mejor inversión que puede hacer una PYME.", icon: "🤝" },
        ],
        quiz: [
          { question: "¿Cuánto más gana Rosa después de formalizarse?", options: [{ text: "Gana lo mismo", correct: false }, { text: "S/ 3,373 más al mes (vendiendo a restaurantes)", correct: true }, { text: "Pierde dinero por los impuestos", correct: false }], explanation: "Rosa pasó de vender S/ 5,000 a S/ 8,500 al mes. Descontando los S/ 127 de impuestos, gana S/ 3,373 más cada mes gracias a los nuevos clientes empresariales." },
          { question: "¿Qué beneficio obtiene Rosa del banco gracias a su RUC?", options: [{ text: "Cuenta gratis", correct: false }, { text: "Acceso a préstamos con tasas preferenciales", correct: true }, { text: "Tarjeta de crédito personal", correct: false }], explanation: "Con su RUC y facturas que demuestran ingresos, Rosa puede acceder a préstamos PYME con tasas preferenciales. Sin formalización, los bancos no tienen cómo verificar sus ingresos." },
        ],
      },
    ],
  },

  // ─── MÓDULO 2: Comprobantes de Pago ──────────────────────────────────
  {
    id: "comprobantes",
    title: "Comprobantes de Pago",
    description: "Domina los tipos de comprobantes: facturas, boletas, notas de crédito y guías de remisión. Sabe cuándo emitir cada uno.",
    icon: "📄",
    color: "#2563EB",
    colorBg: "#EFF6FF",
    difficulty: "Básico",
    lessons: [
      {
        id: "c-1",
        title: "Factura vs. Boleta: ¿cuándo usar cada una?",
        description: "La diferencia más importante que todo negocio debe conocer.",
        xpReward: 50,
        story: [
          { title: "La confusión de Rosa", content: "Un cliente entra a la bodega de Rosa y le pide una factura por S/ 350. Otro cliente compra S/ 15 de galletas y pide boleta. Rosa sabe que son diferentes pero no está segura de cuándo dar cada una. Su error más común: dar boleta a empresas que necesitan factura.", icon: "😅" },
          { title: "La regla de oro", content: "FACTURA: Se emite cuando el comprador tiene RUC (es empresa o persona con negocio). Permite al comprador usar el IGV como crédito fiscal. Es obligatoria para ventas a empresas.\n\nBOLETA: Se emite al consumidor final (persona sin RUC o que no necesita crédito fiscal). Para ventas menores a S/ 5 puedes no emitir boleta, pero sí debes hacerlo si el cliente la pide.", icon: "📋" },
          { title: "Rosa aprende a preguntar", content: "Ahora Rosa tiene un truco simple: cuando un cliente paga, pregunta '¿Con factura o boleta?'. Si dicen factura, pide el RUC de la empresa. Si dicen boleta o no piden nada, emite boleta con el DNI del cliente (o sin datos si es menor a S/ 700). Simple.", icon: "💬" },
          { title: "El impacto del IGV", content: "El restaurante 'El Sabor de Casa' le compra S/ 2,400 con factura. Esos S/ 2,400 incluyen S/ 366 de IGV (18%). El restaurante puede descontar esos S/ 366 de su propio pago de impuestos. Por eso las empresas NECESITAN factura — les ahorra dinero. Si Rosa no emite factura, pierde al cliente.", icon: "💰" },
        ],
        quiz: [
          { question: "Un restaurante con RUC compra S/ 1,500 en mercadería. ¿Qué comprobante emites?", options: [{ text: "Boleta", correct: false }, { text: "Factura", correct: true }, { text: "Cualquiera de los dos", correct: false }], explanation: "A empresas con RUC siempre se emite factura. Esto les permite usar el IGV como crédito fiscal." },
          { question: "¿Cuánto IGV incluye una venta de S/ 1,000?", options: [{ text: "S/ 180 (18%)", correct: false }, { text: "S/ 152.54 (18/118 del total)", correct: true }, { text: "S/ 100 (10%)", correct: false }], explanation: "El IGV del 18% ya está incluido en el precio total. Para calcular el IGV de S/ 1,000: S/ 1,000 × 18 / 118 = S/ 152.54." },
        ],
      },
      {
        id: "c-2",
        title: "Notas de crédito y débito",
        description: "Qué hacer cuando hay errores en una factura o devoluciones.",
        xpReward: 50,
        story: [
          { title: "El error de Rosa", content: "Rosa emitió una factura a 'El Sabor de Casa' por S/ 2,400 pero se equivocó: en realidad eran S/ 2,200. No puede borrar ni tachar la factura — las facturas electrónicas son documentos legales ante SUNAT. ¿Qué hace?", icon: "😱" },
          { title: "La nota de crédito al rescate", content: "La Nota de Crédito es el documento que anula o modifica una factura emitida. Rosa emite una nota de crédito por S/ 200 (la diferencia) referenciando la factura original. Esto corrige el monto sin problemas legales. También se usa cuando un cliente devuelve mercadería.", icon: "📝" },
          { title: "¿Y la nota de débito?", content: "La Nota de Débito es lo contrario: se usa cuando el monto correcto es MAYOR al facturado. Si Rosa facturó S/ 2,200 pero en realidad eran S/ 2,400, emite una nota de débito por S/ 200. También se usa para cobrar intereses por pago tardío o penalidades.", icon: "📈" },
          { title: "Rosa lleva el control", content: "Ahora Rosa anota en Krece cada factura emitida. Si hay un error, sabe exactamente qué documento emitir: Nota de Crédito para disminuir, Nota de Débito para aumentar. Siempre referenciando la factura original. Así SUNAT tiene todo el rastro completo.", icon: "✅" },
        ],
        quiz: [
          { question: "Rosa facturó S/ 3,000 pero el monto real era S/ 2,500. ¿Qué emite?", options: [{ text: "Una nueva factura", correct: false }, { text: "Nota de crédito por S/ 500", correct: true }, { text: "Nota de débito por S/ 500", correct: false }], explanation: "La nota de crédito se usa para reducir el monto de una factura ya emitida. Rosa emite una NC por la diferencia de S/ 500." },
          { question: "¿Puedes borrar una factura electrónica con error?", options: [{ text: "Sí, desde la Clave SOL", correct: false }, { text: "No, debes emitir una nota de crédito", correct: true }, { text: "Sí, si es el mismo día", correct: false }], explanation: "Las facturas electrónicas son documentos legales que no se pueden borrar ni modificar. Para corregir errores se emiten notas de crédito o débito." },
        ],
      },
      {
        id: "c-3",
        title: "Guías de remisión",
        description: "El documento obligatorio para transportar mercadería.",
        xpReward: 50,
        story: [
          { title: "El camión detenido", content: "Rosa contrató una camioneta para llevar un pedido grande a un restaurante en Miraflores. En el camino, la policía detuvo al transportista y pidió la guía de remisión. No la tenía. Le retuvieron la mercadería. Rosa perdió S/ 1,800 en productos perecibles y al cliente.", icon: "🚛" },
          { title: "¿Qué es la guía de remisión?", content: "Es el documento que sustenta el traslado de mercadería. Hay dos tipos:\n• Guía del Remitente: la emite quien envía la mercadería (Rosa)\n• Guía del Transportista: la emite la empresa de transporte\n\nPara traslados dentro de la misma ciudad con vehículos propios, solo necesitas la guía del remitente. Para transporte tercerizado o entre ciudades, necesitas ambas.", icon: "📦" },
          { title: "Rosa emite sus guías", content: "Ahora, antes de cada envío, Rosa emite la guía de remisión electrónica desde su portal SUNAT. Incluye: datos del destinatario, descripción de la mercadería, dirección de partida y llegada, datos del transportista. Le toma 3 minutos y evita problemas en el camino.", icon: "📋" },
          { title: "Nunca más una retención", content: "Desde entonces, cada despacho de Rosa va con su guía impresa o en PDF en el celular del transportista. Incluso sus clientes restaurantes valoran que sea tan organizada. Otro beneficio inesperado de la formalización: profesionalismo y confianza.", icon: "🌟" },
        ],
        quiz: [
          { question: "¿Qué pasa si transportas mercadería sin guía de remisión?", options: [{ text: "Nada, es opcional", correct: false }, { text: "La policía puede retener la mercadería", correct: true }, { text: "Solo te ponen una multa leve", correct: false }], explanation: "Sin guía de remisión, la policía o SUNAT pueden retener la mercadería. Además, no puedes demostrar la procedencia lícita de los bienes." },
          { question: "¿Quién emite la guía del remitente?", options: [{ text: "La empresa de transporte", correct: false }, { text: "El que envía la mercadería", correct: true }, { text: "SUNAT", correct: false }], explanation: "La guía del remitente la emite quien envía (despacha) la mercadería. El transportista emite su propia guía del transportista." },
        ],
      },
      {
        id: "c-4",
        title: "Facturación electrónica paso a paso",
        description: "Cómo emitir tu primera factura electrónica desde el portal SUNAT.",
        xpReward: 75,
        story: [
          { title: "El miedo a lo digital", content: "Rosa sabía que necesitaba emitir facturas electrónicas pero le daba miedo la tecnología. 'Yo no sé de computadoras', decía. Pero cuando vio que se podía hacer desde el celular con el portal de SUNAT, decidió intentarlo.", icon: "😟" },
          { title: "Paso a paso en el portal", content: "1. Entrar a nubefact.sunat.gob.pe o usar la app de SUNAT\n2. Iniciar sesión con su RUC y Clave SOL\n3. Seleccionar 'Emitir Factura'\n4. Llenar los datos del cliente (RUC, razón social)\n5. Agregar los productos con precio y cantidad\n6. El sistema calcula el IGV automáticamente\n7. Revisar y presionar 'Emitir'\n\nLa factura se envía automáticamente a SUNAT y al correo del cliente.", icon: "📲" },
          { title: "La primera factura de Rosa", content: "Rosa emitió su primera factura en 5 minutos. Puso:\n• Cliente: Restaurant El Sabor de Casa SAC\n• RUC: 20601234567\n• Producto: Arroz Extra x 10 sacos — S/ 850\n• Producto: Aceite Primor x 24 und — S/ 720\n• Total: S/ 1,570 (incluye IGV S/ 239.49)\n\nEl restaurante recibió la factura en su correo al instante.", icon: "✨" },
          { title: "Rosa ya es experta", content: "Después de 10 facturas, Rosa lo hace en 2 minutos. Tiene guardados los datos de sus clientes frecuentes. Incluso creó una lista de sus productos más vendidos para no escribir todo cada vez. Lo que parecía difícil, era solo cuestión de practicar.", icon: "💪" },
        ],
        quiz: [
          { question: "¿Qué necesitas para emitir una factura electrónica?", options: [{ text: "Un software especial costoso", correct: false }, { text: "RUC, Clave SOL y el portal gratuito de SUNAT", correct: true }, { text: "Contratar a un contador", correct: false }], explanation: "SUNAT ofrece un portal gratuito para emitir facturas electrónicas. Solo necesitas tu RUC y Clave SOL. No necesitas comprar ningún software." },
          { question: "¿Quién calcula el IGV en la factura electrónica?", options: [{ text: "Tú lo calculas manualmente", correct: false }, { text: "El sistema lo calcula automáticamente", correct: true }, { text: "El contador", correct: false }], explanation: "El portal de SUNAT calcula el IGV automáticamente cuando ingresas los precios. Solo necesitas poner los montos y el sistema hace el cálculo." },
        ],
      },
      {
        id: "c-5",
        title: "Errores comunes al emitir comprobantes",
        description: "Los 5 errores que más multas generan y cómo evitarlos.",
        xpReward: 50,
        story: [
          { title: "El vecino multado", content: "Don Pedro, vecino de Rosa, recibió una multa de S/ 2,200 de SUNAT por errores en sus comprobantes. Rosa se asustó y decidió investigar cuáles son los errores más comunes para no cometer los mismos.", icon: "😨" },
          { title: "Los 5 errores fatales", content: "1. No emitir comprobante: Multa del 0.6% de los ingresos (mínimo 10% de la UIT = S/ 515)\n2. Emitir boleta cuando corresponde factura: El cliente pierde su crédito fiscal\n3. Datos incorrectos del cliente: RUC mal escrito invalida la factura\n4. No declarar ventas: Si SUNAT cruza tu info con la de tus clientes, detecta inconsistencias\n5. No guardar copias: Debes conservar comprobantes por 5 años", icon: "⚠️" },
          { title: "Cómo protegerse", content: "Rosa implementó 3 reglas simples:\n• Siempre pide el RUC al cliente ANTES de emitir (verifica en sunat.gob.pe/cl-ti-itmrconsruc)\n• Emite el comprobante EN EL MOMENTO de la venta, no después\n• Guarda todo en digital (el portal SUNAT guarda copia automáticamente)\n\nCon estas 3 reglas, Rosa duerme tranquila.", icon: "🛡️" },
          { title: "Rosa ayuda a Don Pedro", content: "Rosa le enseñó a Don Pedro a usar el verificador de RUC y a emitir facturas electrónicas. Don Pedro pagó su multa con gradualidad (descuento del 95% por corrección voluntaria) y ahora emite todo correctamente. Moraleja: prevenir cuesta S/ 0, corregir cuesta miles.", icon: "🤝" },
        ],
        quiz: [
          { question: "¿Cuánto tiempo debes guardar tus comprobantes de pago?", options: [{ text: "1 año", correct: false }, { text: "5 años", correct: true }, { text: "No es necesario guardarlos", correct: false }], explanation: "SUNAT exige conservar los comprobantes por 5 años. Las facturas electrónicas se guardan automáticamente en el portal, pero es bueno tener respaldo." },
          { question: "¿Cómo puedes reducir una multa de SUNAT?", options: [{ text: "No se puede", correct: false }, { text: "Con gradualidad por corrección voluntaria (hasta 95% de descuento)", correct: true }, { text: "Pidiendo en la municipalidad", correct: false }], explanation: "SUNAT ofrece un régimen de gradualidad que puede reducir las multas hasta un 95% si corriges voluntariamente antes de que te notifiquen." },
        ],
      },
    ],
  },

  // ─── MÓDULO 3: Obligaciones con SUNAT ────────────────────────────────
  {
    id: "obligaciones-sunat",
    title: "Obligaciones con SUNAT",
    description: "Declaraciones mensuales, libros electrónicos, SIRE y cronograma de vencimientos. Todo lo que debes cumplir para estar al día.",
    icon: "🏛️",
    color: "#7C3AED",
    colorBg: "#F5F3FF",
    difficulty: "Intermedio",
    lessons: [
      {
        id: "s-1",
        title: "Declaración mensual IGV-Renta",
        description: "Qué es, cuándo presentarla y cómo hacerlo sin contador.",
        xpReward: 75,
        story: [
          { title: "El primer susto de Rosa", content: "Rosa recibió un mensaje de SUNAT: 'Su declaración mensual de enero está pendiente'. No sabía qué era eso. ¿Declaración? ¿De qué? Pensó que al pagar sus S/ 75 del RER ya estaba al día. Pero no — pagar y declarar son dos cosas diferentes.", icon: "📩" },
          { title: "¿Qué es la declaración mensual?", content: "Cada mes debes presentar el Formulario Virtual 621 donde le dices a SUNAT:\n• Cuánto vendiste (con IGV)\n• Cuánto compraste (con IGV)\n• La diferencia es lo que pagas de IGV\n• Además pagas el impuesto a la renta (1.5% en RER)\n\nEs como contarle a SUNAT: 'este mes me fue así'. El plazo depende del último dígito de tu RUC.", icon: "📊" },
          { title: "El cronograma de vencimientos", content: "SUNAT publica cada año el cronograma de vencimientos. Si tu RUC termina en 1, declaras alrededor del 12 del mes siguiente. Si termina en 5, alrededor del 16. Rosa tiene RUC terminado en 2, así que su plazo es alrededor del 13 de cada mes. Si se pasa del plazo: multa + intereses.", icon: "📅" },
          { title: "Rosa declara sola", content: "Rosa entra a SUNAT Operaciones en Línea con su Clave SOL, busca 'Declara Fácil' y llena su formulario 621. Solo necesita su registro de ventas (facturas emitidas) y compras (facturas recibidas). En 10 minutos declara y paga desde su app del banco. Ya no necesita ir a ningún lado.", icon: "🎯" },
        ],
        quiz: [
          { question: "¿Cuándo debe presentar Rosa su declaración mensual?", options: [{ text: "El último día del mes", correct: false }, { text: "Según el cronograma de SUNAT (por último dígito del RUC)", correct: true }, { text: "Cuando ella quiera", correct: false }], explanation: "El plazo de declaración depende del último dígito de tu RUC. SUNAT publica un cronograma anual con las fechas exactas." },
          { question: "¿Qué pasa si no presentas la declaración a tiempo?", options: [{ text: "Nada, puedes hacerlo después", correct: false }, { text: "Multa + intereses moratorios", correct: true }, { text: "Te quitan el RUC", correct: false }], explanation: "Presentar fuera de plazo genera multa (1 UIT máximo, con gradualidad) e intereses moratorios diarios sobre el impuesto no pagado." },
        ],
      },
      {
        id: "s-2",
        title: "¿Qué es el SIRE y cómo te afecta?",
        description: "El nuevo sistema de SUNAT que reemplaza los libros de ventas y compras.",
        xpReward: 75,
        story: [
          { title: "Rosa recibe un aviso", content: "SUNAT le envió un correo a Rosa: 'A partir de este período, usted está obligada a usar el SIRE para generar sus registros de ventas y compras'. Rosa no tenía idea de qué era el SIRE. Sonaba complicado.", icon: "📧" },
          { title: "SIRE en simple", content: "El SIRE (Sistema Integrado de Registros Electrónicos) es el nuevo sistema de SUNAT que reemplaza los viejos libros de ventas y compras. Antes, tú armabas tus registros. Ahora, SUNAT te prepara una 'propuesta' basada en las facturas electrónicas que ya tiene. Tú solo revisas, ajustas si falta algo, y aceptas.", icon: "🔄" },
          { title: "Las propuestas del SIRE", content: "Cada mes SUNAT te genera dos propuestas:\n• RVIE (Registro de Ventas): Todas las facturas y boletas que emitiste\n• RCE (Registro de Compras): Todas las facturas que tus proveedores emitieron a tu RUC\n\nTú revisas que estén completas, agregas lo que falte (compras con boleta, por ejemplo) y generas el registro definitivo.", icon: "📑" },
          { title: "Rosa usa Krece para el SIRE", content: "Con Krece, Rosa ve sus propuestas del SIRE automáticamente. La app le avisa si falta algún comprobante y le muestra un resumen claro de sus ventas y compras del mes. Lo que antes le tomaba horas de revisión manual, ahora lo hace en 15 minutos.", icon: "✨" },
        ],
        quiz: [
          { question: "¿Qué es una propuesta del SIRE?", options: [{ text: "Una sugerencia de cuánto pagar", correct: false }, { text: "Un borrador de tus registros de ventas/compras que SUNAT prepara con las facturas electrónicas", correct: true }, { text: "Una oferta de financiamiento", correct: false }], explanation: "Las propuestas del SIRE son borradores que SUNAT genera automáticamente con la información de las facturas electrónicas. Tú las revisas y confirmas." },
          { question: "¿Qué significan RVIE y RCE?", options: [{ text: "Registro de Valores y Registro de Cuentas", correct: false }, { text: "Registro de Ventas e Ingresos Electrónico y Registro de Compras Electrónico", correct: true }, { text: "Reporte de Ventas y Reporte de Compras", correct: false }], explanation: "RVIE es el Registro de Ventas e Ingresos Electrónico (tus ventas) y RCE es el Registro de Compras Electrónico (tus compras). Ambos se gestionan en el SIRE." },
        ],
      },
      {
        id: "s-3",
        title: "Libros electrónicos obligatorios",
        description: "Qué libros debes llevar según tu régimen y cómo gestionarlos.",
        xpReward: 50,
        story: [
          { title: "¿Libros? ¿Cuáles libros?", content: "Un día Rosa escuchó que 'las empresas deben llevar libros contables'. Se imaginó cuadernos enormes con números. Pero en realidad, los 'libros' hoy son electrónicos y dependen de tu régimen tributario.", icon: "📚" },
          { title: "Libros según tu régimen", content: "NRUS: No lleva ningún libro contable. Solo guarda comprobantes.\nRER: Registro de Compras + Registro de Ventas (ahora vía SIRE)\nRégimen MYPE (hasta 300 UIT): Registro de Ventas, Registro de Compras, Libro Diario Simplificado\nRégimen General: Todos los libros (diario, mayor, inventarios, etc.)", icon: "📋" },
          { title: "Rosa y el PLE", content: "Para el RER, Rosa solo necesita el Registro de Compras y Ventas, que ahora se gestionan vía SIRE. Antes se usaba el PLE (Programa de Libros Electrónicos), pero SUNAT está migrando todo al SIRE. Rosa solo necesita revisar sus propuestas SIRE cada mes y confirmarlas.", icon: "💻" },
          { title: "El orden es libertad", content: "Llevar los libros al día no es solo obligación — es información. Rosa ahora sabe exactamente cuánto vendió y compró cada mes, quiénes son sus mejores clientes y proveedores, y cuánto IGV tiene a favor. Esa información le permite negociar mejor y planificar sus compras.", icon: "📊" },
        ],
        quiz: [
          { question: "¿Qué libros debe llevar Rosa en el RER?", options: [{ text: "Todos los libros contables", correct: false }, { text: "Solo Registro de Compras y Registro de Ventas", correct: true }, { text: "Ninguno", correct: false }], explanation: "En el Régimen Especial (RER) solo se requieren el Registro de Compras y el Registro de Ventas, que se gestionan a través del SIRE." },
          { question: "¿Qué sistema está reemplazando al PLE?", options: [{ text: "El PDT", correct: false }, { text: "El SIRE", correct: true }, { text: "El SOL", correct: false }], explanation: "SUNAT está migrando el Programa de Libros Electrónicos (PLE) al SIRE (Sistema Integrado de Registros Electrónicos) de manera progresiva." },
        ],
      },
      {
        id: "s-4",
        title: "Calendario tributario 2025-2026",
        description: "Fechas clave que no puedes olvidar para evitar multas.",
        xpReward: 50,
        story: [
          { title: "Rosa casi se olvida", content: "Era 14 de marzo y Rosa estaba tranquila. Pero su amiga contadora le escribió: '¡Rosa, mañana vence tu declaración de febrero!'. Rosa entró en pánico, corrió a declarar y llegó justo a tiempo. Nunca más quería pasar ese susto.", icon: "😰" },
          { title: "Cómo funciona el cronograma", content: "SUNAT asigna fechas de vencimiento según el último dígito de tu RUC:\n• RUC termina en 0: ~día 12 del mes siguiente\n• RUC termina en 1: ~día 13\n• RUC termina en 2-3: ~día 14\n• RUC termina en 4-5: ~día 15\n• RUC termina en 6-7: ~día 16\n• RUC termina en 8-9: ~día 17\n\nEstas fechas pueden variar — siempre consulta el cronograma oficial.", icon: "📅" },
          { title: "Fechas especiales del año", content: "Además de la declaración mensual, hay fechas clave:\n• Marzo-Abril: Declaración Jurada Anual del año anterior\n• Julio: Gratificación (si tienes empleados)\n• Diciembre: Gratificación + CTS\n• Todo el año: Pagos a cuenta del Impuesto a la Renta\n\nRosa las anotó todas en el calendario de su celular con alarma.", icon: "🗓️" },
          { title: "Rosa programa sus alarmas", content: "Ahora Rosa tiene una alarma 3 días antes de cada vencimiento. Krece también le envía recordatorios automáticos. Desde que se organizó con el calendario, nunca más pagó una multa por declaración tardía. El truco es simple: anticiparse.", icon: "⏰" },
        ],
        quiz: [
          { question: "Si tu RUC termina en 5, ¿alrededor de qué día del mes vence tu declaración?", options: [{ text: "Día 10", correct: false }, { text: "Día 15", correct: true }, { text: "Día 20", correct: false }], explanation: "Los RUC terminados en 4-5 tienen vencimiento alrededor del día 15 del mes siguiente al período tributario. Siempre verifica el cronograma oficial." },
          { question: "¿Cuándo se presenta la Declaración Jurada Anual?", options: [{ text: "En enero", correct: false }, { text: "Entre marzo y abril del año siguiente", correct: true }, { text: "En diciembre", correct: false }], explanation: "La Declaración Jurada Anual del Impuesto a la Renta se presenta entre marzo y abril del año siguiente al ejercicio fiscal." },
        ],
      },
    ],
  },

  // ─── MÓDULO 4: Gestión de Flujo de Caja ──────────────────────────────
  {
    id: "flujo-de-caja",
    title: "Gestión de tu Flujo de Caja",
    description: "Aprende a separar tu dinero personal del negocio, controlar ingresos y egresos, y nunca quedarte sin saldo el día de pago.",
    icon: "💰",
    color: "#059669",
    colorBg: "#ECFDF5",
    difficulty: "Intermedio",
    lessons: [
      {
        id: "fc-1",
        title: "Separa tu bolsillo del negocio",
        description: "El error #1 de toda PYME y cómo resolverlo hoy.",
        xpReward: 50,
        story: [
          { title: "El mes que Rosa no pudo pagar", content: "Era fin de mes y Rosa necesitaba S/ 3,200 para pagarle a sus proveedores. Revisó su cuenta: solo tenía S/ 800. ¿Qué pasó? Durante el mes, Rosa sacó S/ 1,500 para el colegio de sus hijos, S/ 600 para la compra del hogar, y S/ 300 para una emergencia dental. Sin darse cuenta, se gastó la plata del negocio.", icon: "😱" },
          { title: "La regla de las dos cuentas", content: "La solución es simple pero poderosa: tener dos cuentas bancarias separadas.\n• Cuenta del NEGOCIO: Aquí entra todo lo que cobras y sale todo lo que pagas a proveedores, impuestos, alquiler del local\n• Cuenta PERSONAL: Te transfieres un 'sueldo' fijo cada mes\n\nRosa se puso un sueldo de S/ 2,000/mes. Todo lo demás se queda en la cuenta del negocio.", icon: "🏦" },
          { title: "El sueldo de Rosa", content: "¿Cómo calculó Rosa su sueldo? Tomó sus gastos personales mensuales fijos:\n• Colegio: S/ 800\n• Casa (alquiler, luz, agua, gas): S/ 650\n• Alimentación familiar: S/ 400\n• Transporte: S/ 150\n• Total: S/ 2,000\n\nEse es su sueldo. Si el negocio tiene un buen mes, puede darse un bono extra. Pero el sueldo base no cambia.", icon: "💵" },
          { title: "Tres meses después", content: "Rosa lleva 3 meses con sus cuentas separadas. Ahora sabe exactamente cuánto gana su negocio (sin mezclar con sus gastos personales). Descubrió que su bodega genera S/ 1,800 de utilidad neta al mes después de pagar todo. Antes no tenía idea. Esa claridad le permite planificar inversiones como ampliar el local.", icon: "📊" },
        ],
        quiz: [
          { question: "¿Por qué Rosa no pudo pagar a sus proveedores?", options: [{ text: "Porque vendió poco", correct: false }, { text: "Porque mezcló el dinero personal con el del negocio", correct: true }, { text: "Porque los proveedores cobraron de más", correct: false }], explanation: "El error más común en PYMEs es usar el dinero del negocio para gastos personales. Al no separar, pierdes visibilidad de cuánto realmente gana tu negocio." },
          { question: "¿Cuál es la solución para no mezclar el dinero?", options: [{ text: "Guardar todo en efectivo", correct: false }, { text: "Tener dos cuentas separadas: negocio y personal", correct: true }, { text: "No tener cuenta bancaria", correct: false }], explanation: "La regla de las dos cuentas te da control total: una cuenta para el negocio y otra para ti. Te transfieres un sueldo fijo cada mes." },
        ],
      },
      {
        id: "fc-2",
        title: "Registra cada sol que entra y sale",
        description: "El hábito que transforma tu negocio en 30 días.",
        xpReward: 50,
        story: [
          { title: "¿Dónde se fue la plata?", content: "Rosa sabía cuánto vendía al mes (por sus facturas y boletas) pero no sabía cuánto gastaba realmente. Compraba mercadería, pagaba luz, pagaba a su ayudante, compraba bolsas... Al final del mes siempre se preguntaba: '¿dónde se fue la plata?'", icon: "🤷‍♀️" },
          { title: "El cuaderno mágico (ahora digital)", content: "Rosa empezó a anotar CADA gasto, por pequeño que sea:\n• Mercadería: S/ 3,200\n• Alquiler del local: S/ 800\n• Luz y agua: S/ 180\n• Ayudante Marcos: S/ 1,200\n• Bolsas y empaques: S/ 85\n• Productos de limpieza: S/ 45\n• Impuestos RER: S/ 127\n• Total gastos: S/ 5,637\n\nCon ventas de S/ 8,500, su utilidad real era S/ 2,863.", icon: "📝" },
          { title: "Ingresos vs Egresos", content: "La clave es registrar los dos lados:\n\nINGRESOS (lo que entra):\n• Ventas con factura\n• Ventas con boleta\n• Ventas en efectivo sin comprobante (¡ojo, debes regularizar!)\n\nEGRESOS (lo que sale):\n• Compras de mercadería\n• Gastos fijos (alquiler, servicios, sueldos)\n• Gastos variables (transporte, empaque)\n• Impuestos\n\nLa diferencia = tu utilidad real.", icon: "⚖️" },
          { title: "Rosa descubre sus fugas", content: "Al registrar todo por un mes, Rosa descubrió que gastaba S/ 340/mes en productos que casi no vendía (los tenía 'por si acaso'). Dejó de comprarlos y esos S/ 340 se convirtieron en utilidad pura. Registrar cada sol es como ponerte lentes: ves todo con claridad.", icon: "🔍" },
        ],
        quiz: [
          { question: "¿Cuál es la utilidad real de Rosa al mes?", options: [{ text: "S/ 8,500 (todo lo que vende)", correct: false }, { text: "S/ 2,863 (ventas menos todos los gastos)", correct: true }, { text: "No se puede saber", correct: false }], explanation: "La utilidad real es Ventas (S/ 8,500) menos todos los gastos (S/ 5,637) = S/ 2,863. Sin registrar cada gasto, nunca sabrías este número." },
          { question: "¿Qué descubrió Rosa al registrar todos sus gastos?", options: [{ text: "Que gastaba en productos que no vendía", correct: true }, { text: "Que su ayudante robaba", correct: false }, { text: "Que el alquiler era muy caro", correct: false }], explanation: "Rosa encontró S/ 340/mes en mercadería estancada. Registrar gastos te muestra 'fugas' que no ves a simple vista." },
        ],
      },
      {
        id: "fc-3",
        title: "Proyecta tus próximos 30 días",
        description: "Anticípate a los problemas de liquidez antes de que lleguen.",
        xpReward: 75,
        story: [
          { title: "El viernes de pánico", content: "Todos los viernes, Rosa se preguntaba: '¿me alcanzará para la próxima semana?'. Vivía en incertidumbre constante. Si un cliente se demoraba en pagar, se armaba un efecto dominó: Rosa no podía pagar al proveedor, el proveedor no le despachaba, y Rosa perdía ventas.", icon: "😰" },
          { title: "La proyección simple", content: "Rosa aprendió a hacer una proyección básica:\n\n¿Cuánto tengo HOY? S/ 4,200\n\nPróximos 30 días — ENTRADAS esperadas:\n• Cobro Restaurant Sabor: S/ 2,400 (vence en 7 días)\n• Ventas estimadas al contado: S/ 4,000\n• Total entradas: S/ 6,400\n\nPróximos 30 días — SALIDAS programadas:\n• Proveedor Alicorp: S/ 3,500 (vence en 5 días)\n• Alquiler: S/ 800 (vence en 15 días)\n• Impuestos: S/ 127 (vence en 13 días)\n• Sueldo Marcos: S/ 1,200 (vence en 30 días)\n• Sueldo Rosa: S/ 2,000 (vence en 30 días)\n• Total salidas: S/ 7,627\n\nSaldo proyectado: S/ 4,200 + S/ 6,400 - S/ 7,627 = S/ 2,973 ✅", icon: "📊" },
          { title: "El semáforo de liquidez", content: "Rosa creó un sistema simple de colores:\n🟢 Verde: Saldo proyectado > S/ 2,000 — todo bien\n🟡 Amarillo: Saldo proyectado entre S/ 500 y S/ 2,000 — ojo, cobra rápido\n🔴 Rojo: Saldo proyectado < S/ 500 — alerta, negocia plazos o cobra urgente\n\nEste semáforo le avisa con tiempo si va a tener problemas.", icon: "🚦" },
          { title: "Rosa duerme tranquila", content: "Ahora Rosa revisa su proyección cada lunes. Si ve amarillo, llama a sus clientes para cobrar antes. Si ve verde, puede aprovechar ofertas de sus proveedores (comprar más barato por volumen). Krece hace esta proyección automáticamente y le manda alertas. Ya no hay viernes de pánico.", icon: "😴" },
        ],
        quiz: [
          { question: "¿Cuál es el saldo proyectado de Rosa para los próximos 30 días?", options: [{ text: "S/ 4,200", correct: false }, { text: "S/ 2,973", correct: true }, { text: "S/ 6,400", correct: false }], explanation: "Saldo actual (S/ 4,200) + Entradas esperadas (S/ 6,400) - Salidas programadas (S/ 7,627) = S/ 2,973. Está en verde." },
          { question: "¿Qué debe hacer Rosa cuando su semáforo está en amarillo?", options: [{ text: "Esperar a que mejore solo", correct: false }, { text: "Cobrar a sus clientes con urgencia y revisar gastos", correct: true }, { text: "Pedir un préstamo inmediatamente", correct: false }], explanation: "En amarillo hay que actuar rápido: cobrar facturas pendientes, negociar plazos con proveedores, y revisar si hay gastos que se puedan postergar." },
        ],
      },
      {
        id: "fc-4",
        title: "Negociar plazos de pago",
        description: "Cómo manejar los cobros y pagos para que tu caja siempre tenga oxígeno.",
        xpReward: 50,
        story: [
          { title: "El descalce de Rosa", content: "Rosa le vende al restaurante a crédito de 30 días, pero su proveedor Alicorp le cobra al contado. Resultado: Rosa paga HOY la mercadería que recién cobrará en 30 días. Eso es un 'descalce de plazos' y es la causa #1 de problemas de liquidez en PYMEs.", icon: "⏳" },
          { title: "La regla de oro del plazo", content: "Regla simple: cobra ANTES de lo que pagas.\n\nSi tu proveedor te cobra a 15 días → cobra a tu cliente a 7 días\nSi tu proveedor te cobra al contado → cobra a tu cliente al contado\n\nRosa negoció con Alicorp pagar a 15 días (antes pagaba al contado) y con el restaurante cobrar a 15 días (antes era a 30). Ahora el dinero fluye.", icon: "🔄" },
          { title: "Descuentos por pronto pago", content: "Rosa también descubrió que puede usar descuentos a su favor:\n• A sus clientes: '5% de descuento si pagas en 7 días' (así cobra más rápido)\n• De sus proveedores: '3% de descuento por pago al contado' (así ahorra en compras)\n\nEl truco es calcular qué le conviene más: el descuento o la liquidez.", icon: "💡" },
          { title: "El flujo equilibrado", content: "Después de renegociar plazos, Rosa ya no tiene meses donde 'no le alcanza'. Sus cobros entran antes que sus pagos. Si un cliente se retrasa, tiene colchón. Este es el secreto de las PYMEs que sobreviven: no es solo vender más, es cobrar a tiempo.", icon: "⚖️" },
        ],
        quiz: [
          { question: "¿Qué es un descalce de plazos?", options: [{ text: "Vender más barato de lo que compras", correct: false }, { text: "Pagar a tus proveedores antes de cobrar a tus clientes", correct: true }, { text: "No tener cuenta bancaria", correct: false }], explanation: "El descalce ocurre cuando pagas antes de cobrar. Si tu proveedor cobra al contado y tu cliente paga en 30 días, tú financias 30 días con tu propia plata." },
          { question: "¿Cuál es la regla de oro del plazo?", options: [{ text: "Pagar lo más tarde posible", correct: false }, { text: "Cobrar ANTES de lo que pagas", correct: true }, { text: "Siempre vender al contado", correct: false }], explanation: "La regla es simple: asegúrate de que tus cobros entren antes que tus pagos. Así tu caja siempre tiene dinero disponible." },
        ],
      },
      {
        id: "fc-5",
        title: "Fondo de emergencia para tu negocio",
        description: "El colchón que te salva cuando todo se complica.",
        xpReward: 50,
        story: [
          { title: "La tubería rota", content: "Un domingo reventó una tubería en la bodega de Rosa. Se inundó parte del almacén y perdió S/ 1,200 en mercadería. Además, tuvo que pagar S/ 800 al gasfitero de emergencia. Total: S/ 2,000 de gasto no previsto. Rosa tuvo que usar la plata destinada a proveedores. El efecto dominó comenzó.", icon: "🌊" },
          { title: "¿Cuánto necesitas de fondo?", content: "La regla de 3 meses: tu fondo de emergencia del negocio debería cubrir 3 meses de gastos fijos.\n\nGastos fijos de Rosa:\n• Alquiler: S/ 800\n• Sueldo Marcos: S/ 1,200\n• Servicios: S/ 180\n• Impuestos: S/ 127\n• Total mensual: S/ 2,307\n\nFondo ideal: S/ 2,307 × 3 = S/ 6,921\n\nRosa abrió una cuenta de ahorros separada solo para esto.", icon: "🏦" },
          { title: "Cómo armarlo poco a poco", content: "Rosa no tenía S/ 6,921 de golpe. Pero empezó a ahorrar el 10% de sus ventas cada mes:\n• Mes 1: S/ 850\n• Mes 2: S/ 850\n• Mes 3: S/ 850\n• ...\n\nEn 8 meses completó su fondo. La clave: hacerlo automático (transferencia programada el día que más vende).", icon: "📈" },
          { title: "La segunda emergencia", content: "6 meses después, un proveedor le mandó mercadería defectuosa y Rosa tuvo que comprar de emergencia a otro proveedor más caro: S/ 1,500 extra. Pero esta vez, tenía su fondo. Pagó sin estrés, sin dejar de pagar a nadie. El fondo de emergencia es la diferencia entre una crisis y un inconveniente.", icon: "💪" },
        ],
        quiz: [
          { question: "¿Cuántos meses de gastos fijos debería cubrir tu fondo de emergencia?", options: [{ text: "1 mes", correct: false }, { text: "3 meses", correct: true }, { text: "12 meses", correct: false }], explanation: "La recomendación es 3 meses de gastos fijos. Esto te da suficiente colchón para manejar emergencias sin afectar las operaciones del negocio." },
          { question: "¿Cómo empezó Rosa a armar su fondo?", options: [{ text: "Pidió un préstamo", correct: false }, { text: "Ahorrando 10% de sus ventas cada mes", correct: true }, { text: "Vendió parte de su negocio", correct: false }], explanation: "Rosa ahorró el 10% de sus ventas mensualmente con una transferencia automática. En 8 meses completó su fondo de emergencia." },
        ],
      },
    ],
  },

  // ─── MÓDULO 5: Detracciones y Retenciones ────────────────────────────
  {
    id: "detracciones",
    title: "Detracciones y Retenciones",
    description: "Entiende estos mecanismos de recaudación para no caer en multas ni perder dinero sin saber por qué.",
    icon: "🛡️",
    color: "#DC2626",
    colorBg: "#FEF2F2",
    difficulty: "Avanzado",
    lessons: [
      {
        id: "d-1",
        title: "¿Qué son las detracciones?",
        description: "El mecanismo que más confunde a las PYMEs, explicado con manzanas.",
        xpReward: 75,
        story: [
          { title: "Rosa no entiende su pago", content: "Rosa vendió S/ 5,000 en mercadería a una empresa constructora. Pero en su cuenta solo le depositaron S/ 4,400. ¿Le robaron S/ 600? No — le aplicaron detracción. Rosa estaba confundida y molesta. Nadie le había explicado esto.", icon: "😤" },
          { title: "Detracciones en simple", content: "Imagina que vendes una torta de S/ 100. Tu cliente NO te paga S/ 100 directamente. En vez de eso:\n• Te deposita S/ 88 en tu cuenta bancaria normal\n• Deposita S/ 12 en tu cuenta de detracciones en el Banco de la Nación\n\nEsos S/ 12 son TUYOS, pero solo puedes usarlos para pagar impuestos a SUNAT. Es la forma del gobierno de asegurarse que pagues tus impuestos.", icon: "🍰" },
          { title: "¿Cuándo aplica?", content: "No todos los productos/servicios tienen detracción. Aplica en casos como:\n• Servicios de construcción: 12%\n• Transporte de carga: 4%\n• Intermediación laboral: 12%\n• Otros servicios empresariales: 12%\n• Minerales, arena, piedra: 10%\n\nPara ventas normales de bodega (abarrotes, limpieza) generalmente NO aplica. Pero si Rosa vende en cantidad a empresas de ciertos rubros, puede aplicar.", icon: "📋" },
          { title: "Rosa entiende su dinero", content: "Rosa revisó su cuenta de detracciones en el Banco de la Nación: tenía S/ 2,400 acumulados de varias ventas a la constructora. Con ese dinero pagó 4 meses de impuestos sin sacar plata de su cuenta principal. La detracción no es dinero perdido — es dinero que adelantas para impuestos.", icon: "💡" },
        ],
        quiz: [
          { question: "¿Qué son las detracciones?", options: [{ text: "Un impuesto adicional", correct: false }, { text: "Un porcentaje que el comprador deposita en tu cuenta del Banco de la Nación para que pagues impuestos", correct: true }, { text: "Una multa de SUNAT", correct: false }], explanation: "La detracción es un mecanismo de recaudación: tu cliente retiene un porcentaje y lo deposita en tu cuenta del Banco de la Nación. Solo puedes usar ese dinero para pagar impuestos." },
          { question: "¿El dinero de la detracción se pierde?", options: [{ text: "Sí, se lo queda SUNAT", correct: false }, { text: "No, es tuyo y lo usas para pagar tus impuestos", correct: true }, { text: "Se devuelve después de un año", correct: false }], explanation: "El dinero de la detracción es tuyo. Está en tu cuenta del Banco de la Nación y puedes usarlo para pagar IGV, Renta, y otros tributos." },
        ],
      },
      {
        id: "d-2",
        title: "Tu cuenta de detracciones",
        description: "Cómo abrir, consultar y usar tu cuenta en el Banco de la Nación.",
        xpReward: 50,
        story: [
          { title: "Rosa busca su cuenta", content: "Rosa escuchó que tenía una 'cuenta de detracciones' pero nunca la había visto. ¿Dónde está? ¿Cómo la abre? ¿Tiene que ir al Banco de la Nación?", icon: "🤔" },
          { title: "Abriendo la cuenta", content: "Si tienes RUC, probablemente ya tienes una cuenta de detracciones generada automáticamente. Para verificar:\n1. Ve a una agencia del Banco de la Nación con tu DNI y RUC\n2. O consulta en SUNAT Operaciones en Línea con tu Clave SOL\n3. Si no tienes cuenta, la puedes abrir gratis en el Banco de la Nación\n\nRosa fue al Banco de la Nación y descubrió que su cuenta ya existía.", icon: "🏦" },
          { title: "Usando el saldo", content: "El saldo de detracciones solo se puede usar para pagar impuestos:\n• IGV mensual\n• Impuesto a la Renta\n• ONP, EsSalud (si tienes empleados)\n• Multas y fraccionamientos\n\nPara pagar, Rosa ingresa a SUNAT SOL, presenta su declaración, y al momento de pagar selecciona 'Banco de la Nación - Cuenta de Detracciones' como medio de pago.", icon: "💳" },
          { title: "Liberación de fondos", content: "Si al final del trimestre te sobra saldo en la cuenta de detracciones (pagaste menos impuestos de lo que te detrajeron), puedes pedir 'liberación de fondos'. SUNAT te devuelve el excedente a tu cuenta bancaria normal. El trámite se hace en línea con la Clave SOL.", icon: "🔓" },
        ],
        quiz: [
          { question: "¿Dónde está la cuenta de detracciones?", options: [{ text: "En cualquier banco", correct: false }, { text: "En el Banco de la Nación", correct: true }, { text: "En SUNAT", correct: false }], explanation: "La cuenta de detracciones está exclusivamente en el Banco de la Nación. Si tienes RUC, probablemente ya se generó automáticamente." },
          { question: "¿Qué puedes hacer si te sobra saldo en la cuenta de detracciones?", options: [{ text: "Nada, se queda ahí", correct: false }, { text: "Pedir liberación de fondos a SUNAT", correct: true }, { text: "Transferir a otra cuenta del Banco de la Nación", correct: false }], explanation: "Si tienes excedente, puedes solicitar la liberación de fondos trimestralmente. SUNAT evalúa que no tengas deudas y devuelve el excedente a tu cuenta bancaria normal." },
        ],
      },
      {
        id: "d-3",
        title: "Retenciones del IGV",
        description: "Cuando tu comprador grande te retiene el 3% y qué hacer con eso.",
        xpReward: 50,
        story: [
          { title: "Otro descuento misterioso", content: "Rosa vendió S/ 4,000 a un supermercado mayorista y le pagaron solo S/ 3,880. Ya conocía las detracciones, pero esta vez el concepto decía 'Retención IGV 3%'. ¿Otro descuento? ¿Cuántos hay?", icon: "🧐" },
          { title: "Retención vs Detracción", content: "Son mecanismos parecidos pero diferentes:\n\nDETRACCIÓN: Tu cliente deposita un % en tu cuenta del Banco de la Nación. Tú usas ese dinero para pagar impuestos.\n\nRETENCIÓN: Tu cliente te retiene 3% del monto total y se lo entrega DIRECTAMENTE a SUNAT como anticipo de TU IGV. No va a una cuenta tuya.\n\n¿Quién retiene? Solo empresas designadas como 'Agentes de Retención' por SUNAT (grandes empresas, supermercados, cadenas).", icon: "⚖️" },
          { title: "¿Cómo recuperar la retención?", content: "La retención del 3% que te descontaron no se pierde — se descuenta de tu pago de IGV mensual.\n\nEjemplo de Rosa:\n• IGV a pagar este mes: S/ 200\n• Retenciones que le hicieron: S/ 120\n• Rosa solo paga: S/ 200 - S/ 120 = S/ 80\n\nSi las retenciones son mayores que su IGV, el excedente se arrastra al mes siguiente o puede pedir devolución.", icon: "📝" },
          { title: "Rosa lleva su control", content: "Rosa ahora anota cada retención que le hacen (aparece en la constancia que le da el comprador). Al momento de declarar, las ingresa en su formulario 621 y se las descuenta. Es dinero que ya pagó por adelantado. Con Krece, esto se registra automáticamente.", icon: "✅" },
        ],
        quiz: [
          { question: "¿Cuál es la diferencia principal entre detracción y retención?", options: [{ text: "No hay diferencia", correct: false }, { text: "La detracción va a tu cuenta del BN, la retención va directo a SUNAT", correct: true }, { text: "La detracción es más cara", correct: false }], explanation: "En la detracción el dinero va a TU cuenta del Banco de la Nación. En la retención, el 3% va directamente a SUNAT como anticipo de tu IGV." },
          { question: "¿Cómo recupera Rosa las retenciones que le hicieron?", options: [{ text: "Pidiendo devolución cada mes", correct: false }, { text: "Descontándolas de su IGV mensual en la declaración", correct: true }, { text: "No se pueden recuperar", correct: false }], explanation: "Las retenciones se descuentan del IGV a pagar en la declaración mensual. Si sobra, el excedente se arrastra al siguiente mes." },
        ],
      },
      {
        id: "d-4",
        title: "Percepciones del IGV",
        description: "Cuando TÚ pagas un extra al comprar ciertos productos.",
        xpReward: 50,
        story: [
          { title: "La factura inflada", content: "Rosa compró S/ 3,000 en cervezas y gaseosas para su bodega. Pero la factura del distribuidor decía S/ 3,060. Los S/ 60 extra eran 'Percepción del IGV 2%'. ¿Ahora le cobran de más cuando COMPRA? Rosa ya estaba harta de tantos mecanismos.", icon: "😤" },
          { title: "Percepción en simple", content: "La Percepción es lo inverso de la Retención:\n• Retención: tu COMPRADOR te descuenta cuando te paga\n• Percepción: tu VENDEDOR te cobra de más cuando tú compras\n\nSolo aplica en ciertos productos (combustibles, cervezas, gaseosas, vidrio, etc.) y ciertos vendedores designados por SUNAT. El porcentaje suele ser 2% del precio de venta.", icon: "🔄" },
          { title: "¿Cómo la recuperas?", content: "Igual que la retención: se descuenta de tu IGV mensual.\n\nEjemplo de Rosa:\n• IGV a pagar: S/ 200\n• Retenciones recibidas: S/ 80\n• Percepciones pagadas: S/ 60\n• IGV final: S/ 200 - S/ 80 - S/ 60 = S/ 60\n\nSi las percepciones + retenciones superan tu IGV, arrastras el saldo o pides devolución después de 3 meses.", icon: "🧮" },
          { title: "El resumen de Rosa", content: "Rosa hizo su cuadro resumen de los 3 mecanismos:\n\n• DETRACCIÓN: Tu cliente deposita en tu cuenta BN → pagas impuestos con eso\n• RETENCIÓN: Tu cliente te descuenta 3% → va a SUNAT → lo descuentas de tu IGV\n• PERCEPCIÓN: Tu proveedor te cobra 2% extra → lo descuentas de tu IGV\n\nLos tres son adelantos de impuestos, no costos extra. Con buen registro, no pierdes ni un sol.", icon: "📊" },
        ],
        quiz: [
          { question: "¿Quién cobra la percepción?", options: [{ text: "Tu cliente cuando te paga", correct: false }, { text: "Tu proveedor cuando le compras ciertos productos", correct: true }, { text: "SUNAT directamente", correct: false }], explanation: "La percepción la cobra tu proveedor (vendedor) agregando un porcentaje extra al precio de venta. Solo aplica en ciertos productos designados por SUNAT." },
          { question: "¿Cuántos mecanismos de recaudación anticipada tiene SUNAT?", options: [{ text: "1 (solo IGV)", correct: false }, { text: "3: detracción, retención y percepción", correct: true }, { text: "5", correct: false }], explanation: "SUNAT tiene 3 mecanismos de recaudación anticipada: detracciones, retenciones y percepciones. Los tres son adelantos de impuestos que puedes descontar o usar para pagar tributos." },
        ],
      },
      {
        id: "d-5",
        title: "Multas comunes y cómo evitarlas",
        description: "Los errores más costosos en detracciones y retenciones.",
        xpReward: 75,
        story: [
          { title: "Don Pedro multado (otra vez)", content: "Don Pedro, el vecino de Rosa, recibió una multa de S/ 2,575 por no depositar la detracción a tiempo. Resulta que como comprador, tenía 5 días hábiles para depositar la detracción de su proveedor. Se le pasó el plazo. SUNAT no perdona.", icon: "💸" },
          { title: "Las multas más comunes", content: "1. No depositar la detracción a tiempo (como comprador): Multa del 50% del monto no depositado\n2. Usar crédito fiscal sin haber depositado la detracción: Pierdes todo el crédito fiscal de esa factura\n3. No tener la constancia de depósito: SUNAT puede desconocer la detracción\n4. Depositar fuera de plazo: Multa + intereses\n5. No usar la cuenta de detracciones para pagar impuestos: El saldo se puede perder como 'ingreso como recaudación' para SUNAT", icon: "⚠️" },
          { title: "Los plazos que debes memorizar", content: "Como COMPRADOR (tú depositas la detracción de tu proveedor):\n• Servicios: Hasta la fecha de pago o 5to día hábil del mes siguiente\n• Bienes: Antes del traslado o dentro de los 5 días hábiles siguientes\n\nComo VENDEDOR (te hacen detracción a ti):\n• Verifica que tu cliente depositó en tu cuenta BN\n• Si no deposita, tú puedes hacerlo y cargarlo al cliente", icon: "📅" },
          { title: "Rosa protege su negocio", content: "Rosa creó un checklist simple:\n✅ ¿Es una operación con detracción? Verificar el tipo de bien/servicio\n✅ ¿Deposité dentro del plazo? (5 días hábiles)\n✅ ¿Tengo la constancia de depósito? Guardar PDF\n✅ ¿Usé la cuenta BN para pagar impuestos? Revisar saldo\n✅ ¿Registré las retenciones y percepciones en mi declaración?\n\nCon este checklist y Krece, Rosa nunca ha recibido una multa.", icon: "✅" },
        ],
        quiz: [
          { question: "¿Cuál es la multa por no depositar la detracción a tiempo?", options: [{ text: "S/ 100 fijos", correct: false }, { text: "50% del monto no depositado", correct: true }, { text: "No hay multa, solo intereses", correct: false }], explanation: "La multa por no depositar la detracción a tiempo es del 50% del monto no depositado. Es una de las multas más duras de SUNAT." },
          { question: "¿Cuántos días hábiles tienes para depositar la detracción de un servicio?", options: [{ text: "1 día", correct: false }, { text: "5 días hábiles del mes siguiente a la fecha de pago", correct: true }, { text: "30 días", correct: false }], explanation: "Para servicios, el plazo es hasta la fecha de pago o el 5to día hábil del mes siguiente, lo que ocurra primero." },
        ],
      },
    ],
  },
];
