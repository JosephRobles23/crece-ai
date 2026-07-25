import {
  Button,
  Card,
  CardHeader,
  CardTitle,
  CardContent,
  Badge,
  AppLayout,
  Sidebar,
  AlertCard,
} from "@krece/ui";

export default function PreviewPage() {
  return (
    <div className="min-h-screen bg-[var(--ivory)] p-8">
      <h1 className="mb-8 text-4xl font-bold">Design System Crece</h1>

      {/* Buttons */}
      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold text-[var(--olive)]">
          Button
        </h2>
        <div className="flex flex-wrap items-center gap-4">
          <Button variant="primary" size="sm">Primary SM</Button>
          <Button variant="primary">Primary Default</Button>
          <Button variant="primary" size="lg">Primary LG</Button>
          <Button variant="secondary" size="sm">Secondary SM</Button>
          <Button variant="secondary">Secondary Default</Button>
          <Button variant="secondary" size="lg">Secondary LG</Button>
          <Button variant="ghost" size="sm">Ghost SM</Button>
          <Button variant="ghost">Ghost Default</Button>
          <Button variant="ghost" size="lg">Ghost LG</Button>
        </div>
      </section>

      {/* Cards */}
      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold text-[var(--olive)]">
          Card
        </h2>
        <div className="grid max-w-2xl grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Ingresos del mes</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">S/ 24,500</p>
              <p className="text-sm text-[var(--olive-mid)]">+12% vs mes anterior</p>
            </CardContent>
          </Card>
          <Card variant="highlight">
            <CardHeader>
              <CardTitle>Saldo actual</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-bold">S/ 18,320</p>
              <p className="text-sm opacity-80">BCP Cuenta corriente</p>
            </CardContent>
          </Card>
        </div>
      </section>

      {/* Badges */}
      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold text-[var(--olive)]">
          Badge
        </h2>
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="lime">Activo</Badge>
          <Badge variant="terracotta">Vencido</Badge>
          <Badge variant="gold">Pendiente</Badge>
          <Badge variant="success">Pagado</Badge>
          <Badge variant="muted">Borrador</Badge>
        </div>
      </section>

      {/* AppLayout */}
      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold text-[var(--olive)]">
          AppLayout
        </h2>
        <div className="overflow-hidden rounded-[16px] border border-[var(--muted)]" style={{ height: 320 }}>
          <AppLayout
            sidebar={
              <Sidebar
                logo={
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-[var(--lime)] font-bold text-[var(--olive)]">
                      C
                    </span>
                    <span className="font-semibold text-[var(--olive)]">Crece</span>
                  </div>
                }
                nav={
                  <div className="flex flex-col gap-1">
                    <div className="rounded-lg bg-[var(--olive)] px-3 py-2 text-sm text-[var(--ivory)]">Dashboard</div>
                    <div className="px-3 py-2 text-sm text-[var(--olive-mid)]">Transacciones</div>
                    <div className="px-3 py-2 text-sm text-[var(--olive-mid)]">Facturas</div>
                  </div>
                }
                footer={
                  <div className="text-sm text-[var(--olive-light)]">usuario@empresa.pe</div>
                }
              />
            }
          >
            <p className="text-[var(--olive-mid)]">Contenido principal aqui</p>
          </AppLayout>
        </div>
      </section>

      {/* AlertCard */}
      <section className="mb-12">
        <h2 className="mb-4 text-2xl font-semibold text-[var(--olive)]">
          AlertCard
        </h2>
        <div className="flex max-w-lg flex-col gap-3">
          <AlertCard
            variant="warning"
            icon="⚠️"
            title="Factura por vencer"
            description="La factura F001-00234 vence en 3 dias."
          />
          <AlertCard
            variant="danger"
            icon="🚨"
            title="Pago atrasado"
            description="Tienes 2 facturas vencidas por S/ 4,200."
          />
          <AlertCard
            variant="info"
            icon="✅"
            title="Conciliacion completada"
            description="Se conciliaron 45 movimientos del BCP."
          />
        </div>
      </section>
    </div>
  );
}
