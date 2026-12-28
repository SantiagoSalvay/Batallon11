import { Tent } from 'lucide-react';

export default function CampsPage() {
  return (
    <div className="panel-vacio">
      <Tent className="h-10 w-10 text-petrol-900" aria-hidden="true" />
      <p className="mt-4 text-lg font-bold text-petrol-900">Próximamente vas a poder pagar tus campamentos acá.</p>
      <p className="mt-2 text-slate-700">Por ahora no tenés que hacer nada.</p>
    </div>
  );
}
