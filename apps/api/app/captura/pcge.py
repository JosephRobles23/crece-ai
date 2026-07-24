"""Plan Contable General Empresarial — hardcoded subset for MVP.

Designed as an injectable parameter: replace with a DB query per tenant later.
"""

UIT_2026 = 5350.00

PCGE_SUBSET: list[dict] = [
    {"codigo": "20", "nombre": "Mercaderías"},
    {"codigo": "33", "nombre": "Inmueble, maquinaria y equipo"},
    {"codigo": "34", "nombre": "Intangibles"},
    {"codigo": "60", "nombre": "Compras (mercadería para reventa)"},
    {"codigo": "61", "nombre": "Variación de existencias"},
    {"codigo": "63", "nombre": "Gastos de servicios prestados por terceros"},
    {"codigo": "64", "nombre": "Gastos por tributos"},
    {"codigo": "65", "nombre": "Otros gastos de gestión"},
    {"codigo": "40", "nombre": "Tributos y contraprestaciones al Estado (IGV)"},
    {"codigo": "42", "nombre": "Cuentas por pagar comerciales – terceros"},
    {"codigo": "10", "nombre": "Efectivo y equivalentes de efectivo"},
]
