import { HeartPulse } from 'lucide-react'

export default function Brand({ light = false }) {
  return (
    <div className="flex items-center gap-3">
      <div className="rounded-2xl bg-teal-600 p-3 text-white shadow-lg shadow-teal-900/10">
        <HeartPulse size={26} />
      </div>

      <div>
        <div className={`text-2xl font-bold tracking-tight ${
          light ? 'text-white' : 'text-slate-900'
        }`}>
          MediFlow
        </div>

        <div className={`text-xs ${
          light ? 'text-slate-400' : 'text-slate-500'
        }`}>
          Healthcare without the wait
        </div>
      </div>
    </div>
  )
}
